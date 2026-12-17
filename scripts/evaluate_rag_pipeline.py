"""Evaluate the production two-stage HTTP pipeline using synthetic, source-locked cases.

Creates local evaluation tickets. Never sends reference answers/evidence to RAG.
Does not retry POST requests or follow redirects. Credentials come from environment.
"""
import argparse
from collections import Counter
from datetime import datetime, timezone
import getpass
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import statistics
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, HTTPRedirectHandler, ProxyHandler, build_opener
import uuid

ROOT = Path(__file__).resolve().parents[1]
EVAL = ROOT / 'data/cellphones/evaluation'
ACTION = {'SUGGESTED': 'ANSWER', 'CLARIFICATION_REQUIRED': 'ASK_CLARIFICATION', 'FALLBACK_TO_AGENT': 'FALLBACK'}


def validate_base(base):
    parsed = urlsplit(base)
    host = parsed.hostname or ''
    try:
        local = host == 'localhost' or ipaddress.ip_address(host).is_loopback
    except ValueError:
        local = False
    if not local or parsed.scheme not in ('http', 'https') or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError('Evaluation backend must be a credential-free loopback HTTP URL')
    if parsed.path.rstrip('/') != '/api/v1':
        raise ValueError('Backend URL must end in /api/v1')
    return base.rstrip('/')


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError('Redirect refused')


class Api:
    def __init__(self, base, token=None):
        self.base, self.token = validate_base(base), token
        self.opener = build_opener(ProxyHandler({}), NoRedirect())

    def call(self, path, payload=None, key=None):
        headers = {'Accept': 'application/json'}
        if self.token:
            headers['Authorization'] = 'Bearer ' + self.token
        if key:
            headers['Idempotency-Key'] = key
        data = None
        if payload is not None:
            data = json.dumps(payload, ensure_ascii=False).encode('utf-8')
            headers['Content-Type'] = 'application/json; charset=utf-8'
        request = Request(self.base + path, data=data, headers=headers)
        with self.opener.open(request, timeout=60) as response:
            raw = response.read(2_000_001)
            if len(raw) > 2_000_000:
                raise ValueError('API response too large')
            return json.loads(raw)


def suggestion_payload(case, top_k=10):
    if not 1 <= top_k <= 10:
        raise ValueError('topK must be 1..10')
    return {'customQuery': case['question'], 'topK': top_k}


def space_requests(previous_start, interval, clock=time.monotonic, sleep=time.sleep):
    if previous_start is not None:
        remaining = previous_start + interval - clock()
        while remaining > 0:
            sleep(min(30, remaining))
            remaining = previous_start + interval - clock()
    return clock()


def intake_payload(case, run_id):
    return {'subject': 'RAG synthetic evaluation', 'description': case['question'],
            'contact': {'fullName': 'RAG synthetic evaluation', 'email': f'rag-{run_id}@example.com'}, 'attachmentIds': []}


def load_cases(cases_path=EVAL / 'test_cases.jsonl', report_path=EVAL / 'validation_report.json'):
    raw = cases_path.read_bytes()
    report = json.loads(report_path.read_text(encoding='utf-8'))
    hashes = {hashlib.sha256(raw).hexdigest(), hashlib.sha256(raw.replace(b'\r\n', b'\n')).hexdigest()}
    if report.get('passed') is not True or report.get('dataset_sha256') not in hashes:
        raise ValueError('Evaluation cases differ from the validated dataset')
    cases = [json.loads(line) for line in raw.decode('utf-8').splitlines() if line]
    if len(cases) != report.get('cases'):
        raise ValueError('Evaluation case count differs from validation')
    return cases


def check_mode(config, mode):
    models = [config.get('preprocessModel', ''), config.get('answerModel', '')]
    if not all(models) or any(model.startswith('mock:') != (mode == 'mock') for model in models):
        raise ValueError('Backend provider mode differs from requested evaluation mode')


def score(case, response, citation_keys):
    action = ACTION.get(response.get('outcome'))
    groups = case.get('required_evidence_groups', [])
    found = sum(bool(set(group) & set(citation_keys)) for group in groups)
    return {'expected_action': case['expected_action'], 'actual_action': action,
            'decision_correct': action == case['expected_action'],
            'operational_error': response.get('outcome') == 'FAILED' or response.get('http_error') is not None,
            'evidence_groups_found': found, 'evidence_groups_total': len(groups),
            'all_evidence_groups_found': found == len(groups) if groups else None}


def verify_citation(citation, chunk, locks):
    key = f"{citation.get('articleCode')}#{chunk.get('chunkIndex')}"
    content = chunk.get('content', '')
    quotes = citation.get('excerpt', '').split('\n\n')
    if (not chunk.get('isActive') or chunk.get('versionId') != citation.get('kbVersionId')
            or hashlib.sha256(content.encode()).hexdigest() != locks.get(key)
            or not quotes or any(not q.strip() or q not in content for q in quotes)):
        return None
    return key


def check_citations(api, response, locks, versions):
    keys, invalid, errors = [], 0, 0
    for citation in response.get('citations', []):
        try:
            chunk = api.call(f'/kb/chunks/{citation["kbChunkId"]}')
            key = verify_citation(citation, chunk, locks)
            if key and versions.get(citation['articleCode']) == citation['kbVersionId']:
                keys.append(key)
            else:
                invalid += 1
        except (HTTPError, URLError, TimeoutError, OSError, KeyError, ValueError):
            errors += 1
    return keys, invalid, errors


def summarize(rows, mode):
    groups = sum(row['evidence_groups_total'] for row in rows)
    times = sorted(row['latency_ms'] for row in rows)
    return {'mode': mode, 'total': len(rows),
            'decision_correct': sum(row['decision_correct'] for row in rows),
            'decision_accuracy': sum(row['decision_correct'] for row in rows) / len(rows) if rows else None,
            'operational_errors': sum(row['operational_error'] for row in rows),
            'outcomes': dict(Counter(row.get('outcome', 'HTTP_ERROR') for row in rows)),
            'fallback_reasons': dict(Counter(row.get('fallback_reason') for row in rows if row.get('fallback_reason'))),
            'citation_group_recall': sum(row['evidence_groups_found'] for row in rows) / groups if groups else None,
            'all_citation_groups_found': sum(row['all_evidence_groups_found'] is True for row in rows),
            'citation_invalid': sum(row.get('invalid_citations', 0) for row in rows),
            'citation_verification_errors': sum(row.get('citation_verification_errors', 0) for row in rows),
            'latency_ms_median': statistics.median(times) if times else None,
            'latency_ms_p95': times[max(0, (95 * len(times) + 99) // 100 - 1)] if times else None,
            'latency_note': 'Scenario wall time includes intake, generation and citation preview HTTP calls. server_pipeline_latency_ms in each row is the backend pipeline measurement.',
            'manual_content_review_required': True,
            'token_usage': None, 'token_usage_note': 'Not exposed by AiRunDto; provider usage is stored in rag_request.stage_metadata.',
            'limitations': ['Mock does not measure model quality.', 'Citation coverage measures cited evidence, not retrieval candidate recall.',
                            'Decision accuracy is not answer correctness. Review required_facts, must_not_claim and clarification_fields manually.']}


def locked_sources(api):
    """Check corpus independently of evaluation labels, before any model request."""
    articles = [json.loads(line) for line in (ROOT / 'data/cellphones/kb/articles.jsonl').read_text(encoding='utf-8').splitlines() if line]
    source_lock = json.loads((EVAL / 'source_lock.json').read_text(encoding='utf-8'))
    current = {}
    page = 0
    while True:
        batch = api.call(f'/kb/articles?size=100&page={page}')
        for article in batch['items']:
            current[article['articleCode']] = article
        if page + 1 >= batch['totalPages']:
            break
        page += 1
    expected_codes = set(source_lock['documents'])
    live_codes = {code for code, article in current.items() if article.get('accessScope') == 'PUBLIC'
                  and any(v['id'] == article.get('currentPublishedVersionId') and v['status'] == 'PUBLISHED' for v in article.get('versions', []))}
    if live_codes != expected_codes or {a['articleCode'] for a in articles} != expected_codes:
        raise ValueError('Live PUBLIC/PUBLISHED corpus is not exactly the locked corpus')
    locks = {}
    versions = {}
    for article in articles:
        code = article['articleCode']
        digest = hashlib.sha256(article['content'].encode()).hexdigest()
        if digest != source_lock['documents'][code]['content_sha256']:
            raise ValueError('Frozen corpus does not match source lock')
        live = current.get(code, {})
        version = next((v for v in live.get('versions', []) if v['id'] == live.get('currentPublishedVersionId')), None)
        if (live.get('accessScope') != 'PUBLIC' or not version or version['status'] != 'PUBLISHED'
                or hashlib.sha256(version['content'].encode()).hexdigest() != digest):
            raise ValueError(f'{code}: current PUBLIC/PUBLISHED corpus differs from locked source')
        versions[code] = version['id']
        for index, chunk in enumerate(article['content'].split('\n\n')):
            locks[f'{code}#{index}'] = hashlib.sha256(chunk.encode()).hexdigest()
    return locks, versions


def run(args):
    api = Api(args.api_base)
    email = os.environ.get('HELPDESK_EMAIL') or input('Agent/supervisor email: ')
    password = os.environ.get('HELPDESK_PASSWORD') or getpass.getpass('Password: ')
    auth = api.call('/auth/login', {'email': email, 'password': password})
    if not {'AGENT', 'SUPERVISOR'} & set(auth['user']['roles']):
        raise ValueError('RAG generation requires AGENT or SUPERVISOR')
    api.token = auth['accessToken']
    config = api.call('/ai/rag/config')
    check_mode(config, args.mode)
    locks, versions = locked_sources(api)
    cases = load_cases()
    if args.ids:
        wanted = set(args.ids.split(','))
        if wanted - {c['id'] for c in cases}:
            raise ValueError('Unknown case ID')
        cases = [c for c in cases if c['id'] in wanted]
    cases = cases[:args.limit]
    run_id = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ') + '-' + uuid.uuid4().hex[:8]
    out = Path(args.output or ROOT / '.work/rag-evaluation' / run_id)
    out.mkdir(parents=True, exist_ok=False)
    rows = []
    previous_start = None
    last_answer_end = None
    consecutive_errors = 0
    stop_reason = None
    requested_ids = [case['id'] for case in cases]
    metadata = {'mode': args.mode, 'created_at': datetime.now(timezone.utc).isoformat(), 'source_versions': versions,
                'api_base': api.base, 'evaluation_run': run_id, 'runtime_config': config, 'top_k': args.top_k,
                'interval_seconds': args.interval_seconds, 'answer_cooldown_seconds': args.answer_cooldown_seconds,
                'max_consecutive_errors': args.max_consecutive_errors}
    for case in cases:
        space_requests(previous_start, args.interval_seconds)
        previous_start = space_requests(last_answer_end, args.answer_cooldown_seconds)
        start = time.monotonic()
        row = {'id': case['id'], 'question': case['question'], 'request_key': f'eval:{run_id}:{case["id"]}'}
        response, keys, invalid, verification_errors = {}, [], 0, 0
        try:
            ticket = api.call('/intake/web-requests', intake_payload(case, run_id), row['request_key'] + ':intake')
            row['ticket_id'] = ticket['ticketId']
            response = api.call(f'/tickets/{ticket["ticketId"]}/ai/suggestions', suggestion_payload(case, args.top_k), row['request_key'])
            if response.get('modelName', '').endswith('/' + config['answerModel']):
                last_answer_end = time.monotonic()
            if args.mode == 'real' and 'mock' in response.get('modelName', '').lower():
                raise ValueError('Real evaluation refused: backend reported mock model')
            row.update(outcome=response.get('outcome'), model=response.get('modelName'), prompt_version=response.get('promptVersion'), run_id=response.get('id'),
                       fallback_reason=response.get('fallbackReason'), answer=response.get('answerText'), citations=response.get('citations', []),
                       server_pipeline_latency_ms=response.get('latencyMs'))
            keys, invalid, verification_errors = check_citations(api, response, locks, versions)
        except HTTPError as error:
            response = {'http_error': error.code}
            row['http_error'] = error.code
        except (URLError, TimeoutError, OSError) as error:
            response = {'http_error': type(error).__name__}
            row['http_error'] = type(error).__name__
        row.update(score(case, response, keys))
        if response.get('http_error') is not None:
            last_answer_end = time.monotonic()  # Ambiguous HTTP failure may have reached stage 2.
        row.update(citation_keys=keys, invalid_citations=invalid, citation_verification_errors=verification_errors, latency_ms=round((time.monotonic() - start) * 1000))
        rows.append(row)
        with (out / 'results.jsonl').open('a', encoding='utf-8') as stream:
            stream.write(json.dumps(row, ensure_ascii=False) + '\n')
        print(f'{case["id"]}: {row.get("outcome", "HTTP_ERROR")} correct={row["decision_correct"]} reason={row.get("fallback_reason")}')
        consecutive_errors = consecutive_errors + 1 if row['operational_error'] else 0
        if consecutive_errors >= args.max_consecutive_errors:
            stop_reason = 'CONSECUTIVE_OPERATIONAL_ERRORS'
        write_reports(out, rows, metadata, requested_ids, stop_reason)
        if stop_reason:
            break
    print(f'Report: {out}')
    return len(rows) == len(cases)


def write_reports(out, rows, metadata, requested_ids, stop_reason):
    summary = dict(summarize(rows, metadata['mode']), **metadata,
                   completed=len(rows) == len(requested_ids), attempted_case_ids=[row['id'] for row in rows],
                   remaining_case_ids=requested_ids[len(rows):], stop_reason=stop_reason,
                   prompt_versions=sorted({row['prompt_version'] for row in rows if row.get('prompt_version')}))
    (out / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    report = ['# Two-stage RAG evaluation', '', f'Mode: {metadata["mode"]}. Cases: {len(rows)}/{len(requested_ids)}. Completed: {summary["completed"]}.',
              f'TopK: {metadata["top_k"]}. Prompt versions: {", ".join(summary["prompt_versions"])}.',
              f'Decisions matching labels: {summary["decision_correct"]}/{len(rows)}. Operational errors: {summary["operational_errors"]}.',
              '', 'These are decision/citation checks, not a semantic answer-quality score. Manual review is required.',
              '', '| Case | Expected | Outcome | Reason | Cited groups |', '|---|---|---|---|---|']
    for row in rows:
        report.append(f'| {row["id"]} | {row["expected_action"]} | {row.get("outcome", "HTTP_ERROR")} | {row.get("fallback_reason") or ""} | {row["evidence_groups_found"]}/{row["evidence_groups_total"]} |')
    (out / 'report.md').write_text('\n'.join(report) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--api-base', default='http://localhost:8080/api/v1')
    parser.add_argument('--mode', choices=['mock', 'real'], required=True)
    parser.add_argument('--limit', type=int, default=50)
    parser.add_argument('--ids', help='Comma-separated stable case IDs')
    parser.add_argument('--top-k', type=int, default=10, help='Context chunks 1..10; record separately when comparing runs')
    parser.add_argument('--interval-seconds', type=float, default=0, help='Minimum start-to-start spacing between new cases; never retries a POST')
    parser.add_argument('--answer-cooldown-seconds', type=float, default=0, help='Wait after a case that reached answer stage; gates that skip stage 2 do not reset this cooldown')
    parser.add_argument('--max-consecutive-errors', type=int, default=3, help='Stop with partial artifacts after this many consecutive operational errors')
    parser.add_argument('--output', help='New directory for artifacts; existing directories are rejected')
    args = parser.parse_args()
    if args.limit < 1 or args.limit > 50:
        parser.error('--limit must be 1..50')
    if not 1 <= args.top_k <= 10 or not 0 <= args.interval_seconds <= 600:
        parser.error('--top-k must be 1..10; --interval-seconds must be 0..600')
    if not 0 <= args.answer_cooldown_seconds <= 600 or not 1 <= args.max_consecutive_errors <= 50:
        parser.error('--answer-cooldown-seconds must be 0..600; --max-consecutive-errors must be 1..50')
    try:
        if not run(args):
            print('Evaluation incomplete: partial artifacts saved; no failed POST was retried.', file=sys.stderr)
            raise SystemExit(2)
    except KeyboardInterrupt:
        print('Evaluation interrupted. Completed cases and checkpoint reports are preserved; no POST was retried.', file=sys.stderr)
        raise SystemExit(130) from None
    except (ValueError, KeyError, HTTPError, URLError, OSError):
        print('Evaluation stopped: check local backend, credentials, provider mode and locked KB. No POST was retried.', file=sys.stderr)
        raise SystemExit(1) from None


if __name__ == '__main__':
    main()
