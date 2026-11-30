"""Replay only Gemini preprocessing on the 27 baseline failures, preserving PUBLIC inputs.

First compile the standalone test utility and dependency classpath:
  backend/mvnw.cmd test-compile dependency:build-classpath -Dmdep.outputFile=target/preprocess-classpath.txt
Then run this script. No RAG HTTP endpoint, Groq client, retrieval, or DB write is used.
"""
import json
import os
from pathlib import Path
import subprocess
import hashlib
from collections import Counter
from evaluate_rag_pipeline import load_cases

ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT / '.work/rag-evaluation/gemini-groq-full-v11/results.jsonl'
OUTPUT = ROOT / '.work/rag-evaluation/preprocess-user-v2'
PROMPT = ROOT / 'data/cellphones/evaluation/prompts/preprocess-user-v2.txt'
REPORT = ROOT / 'data/cellphones/evaluation/buoc-1-prompt-moi-27-cau.md'


def prepare(select_all=False, output_prefix='preprocess-user-v2'):
    cases = {c['id']: c for c in load_cases()}
    baseline = [json.loads(line) for line in BASELINE.read_text(encoding='utf-8').splitlines()]
    selected = baseline if select_all else [r for r in baseline if r['decision_correct'] is False]
    expected_count = 50 if select_all else 27
    if len(selected) != expected_count or len({r['id'] for r in selected}) != expected_count:
        raise ValueError('Unexpected number of unique baseline cases')
    records = []
    for row in selected:
        if cases[row['id']]['question'] != row['question']:
            raise ValueError('Frozen dataset question differs from baseline')
    ids = ','.join(str(int(r['run_id'])) for r in selected)
    sql = """SELECT JSON_OBJECT('run_id',a.id,'ticket_id',a.ticket_id,'actor_id',a.requested_by,
      'input_hash',r.input_hash,'request_key',r.request_key,'subject',t.subject,
      'old_plan',JSON_EXTRACT(r.stage_metadata,'$.queryPlan'),
      'messages',(SELECT JSON_ARRAYAGG(JSON_OBJECT('id',m.id,'text',m.body,'occurred_at',m.occurred_at))
       FROM ticket_message m WHERE m.ticket_id=t.id AND m.visibility='PUBLIC'))
      FROM ai_run a JOIN rag_request r ON r.ai_run_id=a.id JOIN ticket t ON t.id=a.ticket_id
      WHERE a.id IN (""" + ids + ') ORDER BY a.id;'
    response = subprocess.run(['docker', 'exec', '-i', 'helpdesk-mysql', 'sh', '-c',
        'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql --default-character-set=utf8mb4 -u "$MYSQL_USER" "$MYSQL_DATABASE" -N -r'],
        input=sql, text=True, encoding='utf-8', capture_output=True, timeout=30)
    if response.returncode:
        raise ValueError('Read-only PUBLIC input export failed')
    audit = {r['run_id']: r for r in map(json.loads, response.stdout.splitlines())}
    if set(audit) != {r['run_id'] for r in selected}:
        raise ValueError('Audit run IDs differ')
    for row in selected:
        old = audit[row['run_id']]
        if row['ticket_id'] != old['ticket_id'] or row['request_key'] != old['request_key']:
            raise ValueError('Original request identifiers differ')
        sources = [{'id': 'question', 'text': row['question']}, {'id': 'subject', 'text': old['subject']}]
        sources += [{'id': 'message:' + str(m['id']), 'text': m['text']}
                    for m in sorted(old['messages'] or [], key=lambda m: (m['occurred_at'], m['id']))]
        records.append({'id': row['id'], 'question': row['question'], 'ticket_id': old['ticket_id'],
                        'actor_id': old['actor_id'], 'input_hash': old['input_hash'], 'sources': sources,
                        'baseline': {'fallback_reason': row['fallback_reason'], 'action': row['actual_action'],
                                     'plan': old['old_plan'], 'run_id': row['run_id']}})
    path = OUTPUT.parent / (output_prefix + '-inputs.jsonl')
    path.write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in records), encoding='utf-8')
    return path


def child_environment():
    env = dict(os.environ)
    # The experiment subprocess receives only the provider credential that it uses.
    for name in list(env):
        if any(token in name.upper() for token in ('GROQ', 'DEEPSEEK', 'OPENAI')):
            del env[name]
    key = env.get('GEMINI_API_KEY', '').strip()
    if not key:
        for line in (ROOT / '.env').read_text(encoding='utf-8-sig').splitlines():
            name, sep, value = line.strip().partition('=')
            if sep and name.strip() == 'GEMINI_API_KEY':
                key = value.strip().strip('"\'')
                break
    if not key:
        raise ValueError('GEMINI_API_KEY missing; never send keys in chat')
    env['GEMINI_API_KEY'] = key
    return env


def render():
    rows = [json.loads(line) for line in (OUTPUT / 'results.jsonl').read_text(encoding='utf-8').splitlines()]
    metadata = json.loads((OUTPUT / 'metadata.json').read_text(encoding='utf-8'))
    counts = Counter(r.get('plan', {}).get('decision', 'PROVIDER_ERROR') for r in rows)
    accepted = sum(r['guard_accepted'] for r in rows)
    ready_pass = sum(r['guard_accepted'] and r['plan']['decision'] == 'READY' for r in rows)
    initial = OUTPUT.parent / 'preprocess-user-v2/results.jsonl'
    previous = ([json.loads(line) for line in initial.read_text(encoding='utf-8').splitlines()]
                if OUTPUT.name != 'preprocess-user-v2' and initial.exists() else [])
    span_errors = [r['id'] for r in rows if any(not f['exact_match'] for f in r.get('fact_spans', []))]
    guard_source = ROOT / 'backend/src/main/java/com/helpdesk/modules/knowledge/rag/pipeline/RagGuards.java'
    summary = dict(metadata, decisions=dict(counts), guard_accepted=accepted, ready_and_guard_accepted=ready_pass,
                   operational_errors=sum(r['operational_error'] for r in rows),
                   input_tokens_reported=sum(r.get('input_tokens', 0) for r in rows),
                   output_tokens_reported=sum(r.get('output_tokens', 0) for r in rows),
                   usage_unknown_cases=sum('input_tokens' not in r or 'output_tokens' not in r for r in rows),
                   cases_with_invalid_fact_spans=span_errors,
                   guard_failure_locations=dict(Counter(r['guard_location'] for r in rows if 'guard_location' in r)),
                   out_of_scope_ids=[r['id'] for r in rows if r.get('plan', {}).get('decision') == 'OUT_OF_SCOPE'],
                   ready_but_guard_rejected_ids=[r['id'] for r in rows if r.get('plan', {}).get('decision') == 'READY' and not r['guard_accepted']],
                   guard_source_sha256=hashlib.sha256(guard_source.read_bytes()).hexdigest(),
                   previous_operational_attempts=len(previous), total_attempts_including_initial=len(rows) + len(previous),
                   previous_unknown_usage_cases=sum('input_tokens' not in r or 'output_tokens' not in r for r in previous))
    summary['semantic_review_note'] = ('Guard acceptance is not prompt compliance or end-to-end accuracy. '
        'Q001 uses received status in query without a fact; Q040 uses purchaseChannel online without a fact. '
        'Q004 still OUT_OF_SCOPE. No stage-2 model was used for this manual review.')
    (OUTPUT / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    lines = ['# Thử prompt mới — chỉ bước 1', '',
        f"Đã thử {len(rows)}/27 câu chưa đạt của lượt 50 câu trước. Model: `{metadata['model']}`.",
        'Không chạy bước 2, không gọi Groq, không truy vấn KB và không sửa prompt/guard của ứng dụng đang chạy.', '',
        f"Quyết định Gemini: {dict(counts)}. Qua guard hiện tại: {accepted}/{len(rows)}; READY và qua guard: {ready_pass}/{len(rows)}.", '',
        f"{len(span_errors)} câu có ít nhất một fact sai đoạn trích/offset UTF-16. Guard chỉ xác nhận hợp đồng dữ liệu; qua guard không chứng minh phân loại đúng.", '',
        'Đây là lượt thử bước chuẩn hóa, không phải điểm đúng của toàn pipeline. Nhãn ANSWER/ASK_CLARIFICATION của bộ cũ là nhãn trả lời cuối cùng; prompt mới yêu cầu READY ngay khi chủ đề tra cứu đủ rõ.',
        'Câu 047 hỏi Shopee: bộ cũ coi ngoài phạm vi; prompt mới chưa nêu rõ loại trừ chính sách của nền tảng khác, nên cần xem riêng phạm vi này.', '',
        'Các điểm cần xử lý tiếp:', '',
        '- **004 vẫn OUT_OF_SCOPE** dù là câu đang cần sửa phân loại. 010, 018, 019, 020, 026, 033, 036 cũng bị phân loại ngoài phạm vi; cần làm rõ ranh giới phạm vi trong prompt.',
        '- Sai offset/đoạn trích vẫn là vấn đề chính. Ví dụ 012: fact `Smem` có start=13/end=17 nhưng đoạn thực tế là `i Sm`. 021 còn sửa dấu trong fact và gán `mới đặt` cho elapsedDays dù không có số/ngày.',
        '- 037 đổi `hai giờ` thành `2 giờ` trong query, không có factRefs; guard chặn dữ kiện số này.',
        '- **Qua guard chưa có nghĩa tuân thủ đầy đủ prompt:** 001 dùng trạng thái chưa nhận hàng trong query nhưng không có fact; 040 dùng kênh mua online trong query nhưng facts/factRefs rỗng. Chưa thể gọi 9 READY qua guard là 9 câu đúng hoàn toàn.',
        '- Hợp đồng prompt/guard còn khác nhau: prompt cho READY kèm ambiguities và model sản phẩm có chữ số không cần factRefs; guard hiện tại không cho phép. membershipTier của guard cũng giới hạn tên hạng, không hỗ trợ đầy đủ đoạn trích mang phủ định. Đây là đối chiếu mã nguồn, không phải các lỗi đều đã xuất hiện trong 27 câu.',
        '- 029 chưa có JSON do lỗi kết nối TRANSPORT_FAILURE; không gán lỗi này cho chất lượng prompt.', '',
        f"Prompt: [preprocess-user-v2.txt](prompts/preprocess-user-v2.txt). SHA-256: `{metadata['prompt_sha256']}`.", '',
        '| Câu | Lý do cũ | Gemini mới | Guard hiện tại |', '|---|---|---|---|']
    for r in rows:
        lines.append(f"| {r['id']} | {r['baseline']['fallback_reason']} | {r.get('plan', {}).get('decision', r.get('provider_error', 'ERROR'))} | {'Qua' if r['guard_accepted'] else r.get('guard_reason', r.get('provider_error', 'ERROR'))} |")
    for r in rows:
        lines += ['', '## ' + r['id'], '', r['question'], '',
                  'Kết quả guard: ' + ('Qua.' if r['guard_accepted'] else r.get('guard_reason', r.get('provider_error', 'ERROR'))) + '.',
                  'Vị trí kiểm tra: `' + r.get('guard_location', '—') + '`.']
        if any(not f['exact_match'] for f in r.get('fact_spans', [])):
            lines += ['', 'Có fact sai đoạn trích/offset UTF-16:', '', '```json', json.dumps(r['fact_spans'], ensure_ascii=False, indent=2), '```']
        lines += ['', 'JSON nguyên bản Gemini (không sửa):', '', '```json', json.dumps(r.get('plan'), ensure_ascii=False, indent=2), '```']
    REPORT.write_text('\n'.join(lines) + '\n', encoding='utf-8')
    published = ROOT / 'data/cellphones/evaluation'
    if previous:
        note = ('\nLượt đầu dừng sau ' + str(len(previous)) + ' lỗi kết nối liên tiếp (không có JSON từ Gemini). '
                'Sau khi kiểm tra kết nối HTTPS hoạt động lại, chạy lại bộ 27 câu vào thư mục riêng; giữ nguyên prompt, model và ngân sách 5 giây/2.500 output token. '
                'Các lượt lỗi ban đầu có usage chưa biết, không coi là 0 token. Tổng lượt gọi thử: ' + str(len(rows) + len(previous)) + '; Groq: 0.\n')
        REPORT.write_text(REPORT.read_text(encoding='utf-8') + note, encoding='utf-8')
        (published / 'preprocess-user-v2-initial-errors.jsonl').write_bytes(initial.read_bytes())
    (published / 'preprocess-user-v2-results.jsonl').write_bytes((OUTPUT / 'results.jsonl').read_bytes())
    (published / 'preprocess-user-v2-summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(summary, ensure_ascii=False))


def main():
    if OUTPUT.exists():
        raise ValueError('Output already exists; refusing accidental duplicate provider calls. Use render() to rebuild reports.')
    inputs = prepare()
    backend = ROOT / 'backend'
    classpath = os.pathsep.join([str(backend / 'target/test-classes'), str(backend / 'target/classes'),
                               (backend / 'target/preprocess-classpath.txt').read_text(encoding='utf-8').strip()])
    java = str(Path(os.environ['JAVA_HOME']) / 'bin/java.exe') if os.environ.get('JAVA_HOME') else 'java'
    subprocess.run([java, '-Dfile.encoding=UTF-8', '-cp', classpath,
                    'com.helpdesk.evaluation.PreprocessOnlyExperiment', str(inputs), str(PROMPT), str(OUTPUT)],
                   cwd=ROOT, env=child_environment(), check=True)
    render()


if __name__ == '__main__':
    main()
