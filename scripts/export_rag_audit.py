"""Read local Docker MySQL stage audit for an evaluation run; never export query plans or secrets."""
import argparse
import json
from pathlib import Path
import re
import subprocess
import sys


def aggregate_usage(rows):
    stages = [stage for row in rows for stage in (row.get('stages') or {}).values()]
    known = [stage for stage in stages if isinstance(stage.get('inputTokens'), int) and isinstance(stage.get('outputTokens'), int)]
    unknown = len(stages) - len(known)
    reported_input = sum(stage['inputTokens'] for stage in known)
    reported_output = sum(stage['outputTokens'] for stage in known)
    return {'reported_stages': len(known), 'unknown_usage_stages': unknown,
            'reported_input_tokens': reported_input, 'reported_output_tokens': reported_output,
            'total_input_tokens': None if unknown else reported_input,
            'total_output_tokens': None if unknown else reported_output,
            'cost': None, 'note': 'Unknown token usage is not zero. Cost requires provider billing/rates; no cost estimate is inferred.'}


def export(folder, container):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_.-]{0,80}', container):
        raise ValueError('Invalid container name')
    summary_path = folder / 'summary.json'
    summary = json.loads(summary_path.read_text(encoding='utf-8'))
    run = summary['evaluation_run']
    if not re.fullmatch(r'[A-Za-z0-9-]{1,70}', run):
        raise ValueError('Invalid evaluation run')
    results = [json.loads(line) for line in (folder / 'results.jsonl').read_text(encoding='utf-8').splitlines()]
    expected = {row['request_key']: row.get('run_id') for row in results if row.get('run_id') is not None}
    sql = "SELECT JSON_OBJECT('request_key',request_key,'run_id',ai_run_id,'stage1_claimed',stage1_claimed,'stage2_claimed',stage2_claimed,'stages',JSON_EXTRACT(stage_metadata,'$.stages'),'failures',JSON_EXTRACT(stage_metadata,'$.failures')) FROM rag_request WHERE request_key LIKE 'eval:" + run + ":%' ORDER BY request_key;"
    # Only this fixed SELECT is sent. Container credentials remain inside its shell environment.
    response = subprocess.run(['docker', 'exec', '-i', container, 'sh', '-c', 'MYSQL_PWD="$MYSQL_PASSWORD" exec mysql -u "$MYSQL_USER" "$MYSQL_DATABASE" -N -r'],
                              input=sql, text=True, capture_output=True, timeout=20)
    if response.returncode:
        raise ValueError('Local Docker audit read failed')
    rows = [json.loads(line) for line in response.stdout.splitlines() if line]
    actual = {row['request_key']: row.get('run_id') for row in rows}
    if actual != expected:
        raise ValueError('Audit run IDs/keys do not match API results; check backend and Docker database')
    (folder / 'stage-audit.jsonl').write_text(''.join(json.dumps(row, ensure_ascii=False) + '\n' for row in rows), encoding='utf-8')
    summary['token_usage'] = aggregate_usage(rows)
    summary['token_usage_note'] = 'Read-only Docker audit matched to API request keys and run IDs; unknown stages are explicit.'
    summary_path.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(summary['token_usage'], ensure_ascii=False))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('report_directory', type=Path)
    parser.add_argument('--container', default='helpdesk-mysql')
    args = parser.parse_args()
    try:
        export(args.report_directory, args.container)
    except (ValueError, KeyError, OSError, subprocess.TimeoutExpired):
        print('Audit export stopped: check local Docker database and report run. No query plan or secret was exported.', file=sys.stderr)
        raise SystemExit(1) from None


if __name__ == '__main__':
    main()
