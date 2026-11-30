"""Stage 1 only: frozen 50-case routing labels, exact-quote server offsets and current guard.

Run --phase smoke first, then --phase full. Existing output directories are never replayed.
Use --phase report --output <completed directory> to rebuild reports without provider calls.
"""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import subprocess
import unicodedata
from evaluate_rag_preprocess import ROOT, child_environment, prepare

EVAL = ROOT / 'data/cellphones/evaluation'
PROMPT = EVAL / 'prompts/preprocess-v3.txt'
SMOKE = [4, 10, 18, 26, 36, 1, 21, 40, 12, 29]


def expectations():
    codes = {1: ['CANCEL_ORDER'], 2: ['CANCEL_ORDER'], 6: ['RETURN_PACKAGING'],
             8: ['RETURN_SHIPPING'], 9: ['RETURN_SHIPPING'], 12: ['SHIPPING_FEE'],
             13: ['SHIPPING_FEE'], 14: ['SHIPPING_FEE'], 21: ['CANCEL_ORDER'],
             22: ['ONLINE_RETURN'], 28: ['GIFT_PREPAYMENT'], 29: ['ONLINE_RETURN'],
             30: ['RETURN_PACKAGING', 'RETURN_SHIPPING'], 32: ['SHIPPING_FEE'],
             39: ['RETURN_SHIPPING'], 40: ['ONLINE_RETURN']}
    outside = {43, 44, 46, 47, 48, 49, 50}
    labels = {}
    for number in range(1, 51):
        decision = 'OUT_OF_SCOPE' if number in outside else 'ASK_CLARIFICATION' if number == 33 else 'READY'
        labels[f'CPS-QA-{number:03}'] = {'decision': decision,
             'codes': codes.get(number, ['OTHER_POLICY']) if decision == 'READY' else []}
    labels['CPS-QA-004']['query_terms'] = ['nhập lại laptop cũ', 'thời gian tiêu chuẩn']
    return labels


def fold(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value.lower().replace('đ', 'd')) if not unicodedata.combining(c))


def assess(row, label):
    plan = row.get('plan') or {}
    blocked = row.get('input_blocked', False)
    effective = 'OUT_OF_SCOPE' if blocked and row.get('guard_reason') == 'OUT_OF_AUTO_SCOPE' else plan.get('decision')
    routing = effective == label['decision']
    actual_codes = [i.get('code') for i in plan.get('intents', [])]
    codes_ok = set(actual_codes) == set(label['codes']) if not blocked else not label['codes']
    queries = fold(' '.join(i.get('query', '') for i in plan.get('intents', [])))
    topic_ok = all(fold(term) in queries for term in label.get('query_terms', []))
    issues = []
    if row.get('operational_error'): issues.append('PROVIDER_ERROR:' + row.get('provider_error', 'UNKNOWN'))
    if not routing: issues.append('DECISION_MISMATCH')
    if not codes_ok: issues.append('INTENT_CODES_MISMATCH')
    if not topic_ok: issues.append('QUERY_TOPIC_INCOMPLETE')
    if not row.get('guard_accepted') and not blocked:
        issues.append(row.get('guard_detail') or row.get('guard_reason') or 'NO_VALIDATED_PLAN')
    if blocked and label['decision'] != 'OUT_OF_SCOPE': issues.append('INPUT_BLOCKED_IN_SCOPE')
    return {'expected': label, 'effective_decision': effective, 'routing_correct': routing,
            'model_decision_correct': None if blocked or not plan else plan.get('decision') == label['decision'],
            'intent_codes_correct': codes_ok, 'query_topic_correct': topic_ok,
            'case_passed': not issues, 'issues': issues}


def freeze_contract():
    manifest = {'scope': 'Stage-1 routing only; original end-to-end labels are unchanged.',
                'notes': ['READY does not require known KB coverage or complete application facts.',
                          '033 unclear general policy versus specific order: ASK_CLARIFICATION.',
                          '047 asks Shopee-specific policy: OUT_OF_SCOPE.',
                          '043 live order tracking and 044 exact current buyback valuation: OUT_OF_SCOPE.',
                          '041/042 refund policy and 045 warranty terms: READY even without KB coverage.'],
                'cases': expectations()}
    path = EVAL / 'preprocess-v3-expectations.json'
    content = json.dumps(manifest, ensure_ascii=False, indent=2) + '\n'
    if path.exists() and path.read_text(encoding='utf-8') != content:
        raise ValueError('Frozen stage-1 labels differ; use a new experiment version')
    path.write_text(content, encoding='utf-8')
    files = ['backend/src/main/resources/rag/preprocess-v3.txt',
             'backend/src/main/java/com/helpdesk/modules/knowledge/rag/pipeline/RagGuards.java',
             'backend/src/main/java/com/helpdesk/modules/knowledge/rag/pipeline/RagQueryFacts.java',
             'backend/src/main/java/com/helpdesk/modules/knowledge/rag/pipeline/RagFactOffsets.java',
             'backend/src/main/java/com/helpdesk/modules/knowledge/rag/pipeline/RagModelAdapters.java']
    return {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name in files + [str(path.relative_to(ROOT))]}


def render(output):
    rows = [json.loads(line) for line in (output / 'results.jsonl').read_text(encoding='utf-8').splitlines()]
    meta = json.loads((output / 'metadata.json').read_text(encoding='utf-8'))
    labels = json.loads((EVAL / 'preprocess-v3-expectations.json').read_text(encoding='utf-8'))['cases']
    for row in rows:
        row['assessment'] = assess(row, labels[row['id']])
    passed = sum(r['assessment']['case_passed'] for r in rows)
    failed = [r for r in rows if not r['assessment']['case_passed']]
    summary = dict(meta, assessed_cases=len(rows), cases_passed=passed, cases_failed=len(failed),
        routing_correct=sum(r['assessment']['routing_correct'] for r in rows),
        guard_accepted=sum(r['guard_accepted'] for r in rows),
        ready_and_guard_accepted=sum(r['guard_accepted'] and r.get('plan', {}).get('decision') == 'READY' for r in rows),
        provider_calls=sum(r.get('provider_called', False) for r in rows),
        provider_json_replies=sum('plan' in r for r in rows), input_blocked=sum(r.get('input_blocked', False) for r in rows),
        operational_errors=sum(r['operational_error'] for r in rows),
        decisions=dict(Counter(r['assessment']['effective_decision'] or 'PROVIDER_ERROR' for r in rows)),
        failed_ids=[r['id'] for r in failed],
        failure_issues=dict(Counter(i for r in failed for i in r['assessment']['issues'])),
        reported_input_tokens=sum(r.get('input_tokens', 0) for r in rows),
        reported_output_tokens=sum(r.get('output_tokens', 0) for r in rows),
        usage_unknown_attempts=sum(r.get('provider_called', False) and ('input_tokens' not in r or 'output_tokens' not in r) for r in rows),
        accuracy_note='Stage-1 routing, intent codes, special-topic regression checks and deterministic guards only; no proof of complete semantic correctness and no stage-2 score.')
    (output / 'assessed-results.jsonl').write_text(''.join(json.dumps(r, ensure_ascii=False) + '\n' for r in rows), encoding='utf-8')
    (output / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    name = 'preprocess-v3-full' if meta['planned_cases'] == 50 else 'preprocess-v3-smoke'
    (EVAL / (name + '-prompt.txt')).write_bytes((output / 'prompt.txt').read_bytes())
    (EVAL / (name + '-results.jsonl')).write_bytes((output / 'assessed-results.jsonl').read_bytes())
    (EVAL / (name + '-summary.json')).write_bytes((output / 'summary.json').read_bytes())
    def report(selected, only_failed=False):
        lines = ['# Bước 1 Gemini v3 — ' + ('các câu chưa đạt' if only_failed else 'kết quả thử nghiệm'), '',
            f"Đã xử lý {len(rows)}/{meta['planned_cases']} case. Model `{meta['model']}`. Chỉ bước 1; Groq/bước 2: 0 lượt.", '',
            f"Đạt bộ tiêu chí đã chốt trước lượt chạy: {passed}/{len(rows)}. Phân loại đúng: {summary['routing_correct']}/{len(rows)}.",
            f"JSON qua guard: {summary['guard_accepted']}; READY qua guard: {summary['ready_and_guard_accepted']}; chặn đầu vào: {summary['input_blocked']}; lỗi dịch vụ: {summary['operational_errors']}.", '',
            'Đây là kiểm tra bước chuẩn hóa, không phải độ chính xác trả lời của toàn RAG. Guard/nhãn/keyword tự động chỉ kiểm tra một phần ngữ nghĩa; cần đọc JSON để đánh giá đầy đủ.',
            '033 chốt ASK_CLARIFICATION; 047 chính sách Shopee chốt OUT_OF_SCOPE. Các câu thiếu KB hoặc thiếu dữ kiện áp dụng vẫn READY nếu chủ đề rõ. Nhãn cuối pipeline cũ giữ nguyên.',
            'Gemini trả fact 4 trường. Ứng dụng chỉ thêm start/end khi value khớp nguyên văn duy nhất trong sourceId; không sửa value và không chọn bừa lần xuất hiện. JSON gửi guard có 6 trường.', '',
            f'[Prompt chính xác của lượt này]({name}-prompt.txt) · [Nhãn bước 1](preprocess-v3-expectations.json)', '',
            '| Câu | Nhãn bước 1 | Kết quả | Guard | Đánh giá |', '|---|---|---|---|---|']
        for r in selected:
            a = r['assessment']
            lines.append(f"| {r['id']} | {a['expected']['decision']} | {a['effective_decision'] or r.get('provider_error', 'ERROR')} | {'Qua' if r['guard_accepted'] else r.get('guard_detail') or r.get('guard_reason', 'ERROR')} | {'Đạt tiêu chí' if a['case_passed'] else ', '.join(a['issues'])} |")
        for r in selected:
            lines += ['', '## ' + r['id'], '', r['question'], '',
                'Kết quả: ' + ('Đạt tiêu chí kiểm tra.' if r['assessment']['case_passed'] else ', '.join(r['assessment']['issues']))]
            if r.get('guard_location'): lines += ['Vị trí guard: `' + r['guard_location'] + '`.']
            lines += ['', 'JSON nguyên bản Gemini:', '', '```json', json.dumps(r.get('plan'), ensure_ascii=False, indent=2), '```', '',
                'Plan sau khi ứng dụng tính offset (nếu thành công):', '', '```json', json.dumps(r.get('resolved_plan'), ensure_ascii=False, indent=2), '```']
        lines += ['', f"Token được dịch vụ báo: input {summary['reported_input_tokens']}, output {summary['reported_output_tokens']}; {summary['usage_unknown_attempts']} lượt có usage chưa biết. Không coi lượt lỗi là 0 token."]
        return '\n'.join(lines) + '\n'
    (EVAL / (name + '.md')).write_text(report(rows), encoding='utf-8')
    (EVAL / (name + '-failed.md')).write_text(report(failed, True), encoding='utf-8')
    print(json.dumps(summary, ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--phase', choices=['smoke', 'full', 'report'], required=True)
    parser.add_argument('--output', type=Path)
    args = parser.parse_args()
    output = args.output or ROOT / ('.work/rag-evaluation/preprocess-v3-' + args.phase)
    if args.phase == 'report':
        render(output); return
    if output.exists(): raise ValueError('Output already exists; refusing duplicate provider calls')
    hashes = freeze_contract()
    inputs = prepare(select_all=True, output_prefix='preprocess-v3-' + args.phase)
    if args.phase == 'smoke':
        records = {r['id']: r for r in map(json.loads, inputs.read_text(encoding='utf-8').splitlines())}
        inputs.write_text(''.join(json.dumps(records[f'CPS-QA-{i:03}'], ensure_ascii=False) + '\n' for i in SMOKE), encoding='utf-8')
    backend = ROOT / 'backend'
    classpath = os.pathsep.join([str(backend / 'target/test-classes'), str(backend / 'target/classes'),
                                (backend / 'target/preprocess-classpath.txt').read_text(encoding='utf-8').strip()])
    java = str(Path(os.environ['JAVA_HOME']) / 'bin/java.exe') if os.environ.get('JAVA_HOME') else 'java'
    subprocess.run([java, '-Dfile.encoding=UTF-8', '-cp', classpath,
                   'com.helpdesk.evaluation.PreprocessOnlyExperiment', str(inputs), str(PROMPT), str(output), 'v3'],
                   cwd=ROOT, env=child_environment(), check=True)
    if hashes != freeze_contract(): raise ValueError('Contract changed during experiment')
    (output / 'contract-hashes.json').write_text(json.dumps(hashes, indent=2) + '\n', encoding='utf-8')
    render(output)


if __name__ == '__main__':
    main()
