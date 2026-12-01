"""Evaluate labelled conversations through the local customer and staff APIs."""
import argparse
import json
import os
import re
import time
import uuid
from pathlib import Path

from evaluate_rag_pipeline import ACTION, Api, EVAL, check_citations, check_mode, locked_sources


def login(base, email, password):
    api = Api(base)
    api.token = api.call('/auth/login', {'email': email, 'password': password})['accessToken']
    return api


def evaluate(args):
    staff = login(args.base, os.environ['HELPDESK_EMAIL'], os.environ['HELPDESK_PASSWORD'])
    customer = login(args.base, os.environ['RAG_CUSTOMER_EMAIL'], os.environ['RAG_CUSTOMER_PASSWORD'])
    config = staff.call('/ai/rag/config')
    check_mode(config, 'real')
    locks, versions = locked_sources(staff)
    cases = [json.loads(line) for line in (EVAL / 'multiturn-cases.jsonl').read_text(encoding='utf8').splitlines()]
    if args.cases:
        selected = set(args.cases.split(','))
        if selected - {case['id'] for case in cases}:
            raise ValueError('Unknown dialogue ID')
        cases = [case for case in cases if case['id'] in selected]
    session = uuid.uuid4().hex
    with args.output.open('x', encoding='utf8') as output:
        for case in cases:
            ticket = None
            for index, turn in enumerate(case['turns'], start=1):
                key = f"dialogue:{session}:{case['id']}:{index}"
                if ticket is None:
                    ticket = customer.call('/intake/web-requests', {
                        'subject': 'Yêu cầu hỗ trợ chính sách', 'description': turn['text'],
                        'attachmentIds': []}, key + ':intake')['ticketId']
                else:
                    customer.call(f'/customer/tickets/{ticket}/messages', {'body': turn['text']})
                run = staff.call(f'/tickets/{ticket}/ai/suggestions', {'topK': 4}, key)
                keys, invalid, errors = check_citations(staff, run, locks, versions)
                action = ACTION.get(run['outcome'], run['outcome'])
                reason = run.get('fallbackReason')
                text = run.get('answerText') or ''
                excerpts = [c['excerpt'] for c in run.get('citations', [])]
                evidence = '\n'.join(excerpts) if turn['action'] == 'ANSWER' else text
                passed = action == turn['action'] and not invalid and not errors
                if turn['action'] == 'FALLBACK':
                    passed &= reason in ('NO_RELEVANT_KB', 'OUT_OF_AUTO_SCOPE')
                if turn.get('chunk'):
                    passed &= turn['chunk'] in keys
                passed &= all(re.search(p, evidence, re.I) is not None for p in turn['terms'])
                passed &= not any(re.search(p, evidence, re.I) for p in turn.get('exclude', []))
                row = dict(case=case['id'], turn=index, ticket=ticket, run=run['id'], expected=turn['action'],
                           action=action, reason=reason, passed=passed, chunks=keys, excerpts=excerpts,
                           clarification=text if action == 'ASK_CLARIFICATION' else None)
                output.write(json.dumps(row, ensure_ascii=False) + '\n')
                output.flush()
                print(case['id'], index, action, reason, passed, flush=True)
                if action == 'ASK_CLARIFICATION' and index < len(case['turns']):
                    staff.call(f'/tickets/{ticket}/messages', {'visibility': 'PUBLIC', 'body': text})
                time.sleep(args.interval)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--cases', help='Comma-separated dialogue IDs. Each starts on a new ticket.')
    parser.add_argument('--interval', type=float, default=12)
    evaluate(parser.parse_args())
