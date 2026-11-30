import unittest

import evaluate_rag_pipeline as runner


class PipelineEvaluationTest(unittest.TestCase):
    def test_run_stops_after_repeated_operational_errors_and_saves_partial_report(self):
        import contextlib
        import io
        import json
        from pathlib import Path
        import tempfile
        from types import SimpleNamespace
        from unittest.mock import patch
        calls = []
        class FakeApi:
            base = 'http://localhost:8080/api/v1'
            def __init__(self, base):
                self.token = None
            def call(self, path, payload=None, key=None):
                if path == '/auth/login':
                    return {'accessToken': 'test-token', 'user': {'roles': ['AGENT']}}
                if path == '/ai/rag/config':
                    return {'preprocessModel': 'gemini:test', 'answerModel': 'openai-compatible:test'}
                if path == '/intake/web-requests':
                    calls.append('intake')
                    return {'ticketId': len(calls)}
                calls.append('suggest')
                return {'id': len(calls), 'outcome': 'FAILED', 'fallbackReason': 'AI_SERVICE_ERROR', 'modelName': 'gemini:test', 'citations': []}
        with tempfile.TemporaryDirectory() as folder:
            args = SimpleNamespace(api_base=FakeApi.base, mode='real', ids=None, limit=5, top_k=4,
                interval_seconds=0, answer_cooldown_seconds=0, max_consecutive_errors=3, output=str(Path(folder) / 'report'))
            cases = [{'id': f'case-{i}', 'question': 'Câu hỏi', 'expected_action': 'ANSWER'} for i in range(5)]
            with patch.object(runner, 'Api', FakeApi), patch.object(runner, 'locked_sources', return_value=({}, {})), patch.object(runner, 'load_cases', return_value=cases), patch.dict('os.environ', {'HELPDESK_EMAIL': 'test@example.com', 'HELPDESK_PASSWORD': 'test-only'}), contextlib.redirect_stdout(io.StringIO()):
                runner.run(args)
            self.assertEqual(calls.count('suggest'), 3)
            self.assertEqual(calls.count('intake'), 3)
            summary = json.loads((Path(args.output) / 'summary.json').read_text(encoding='utf-8'))
            self.assertFalse(summary['completed'])
            self.assertEqual(summary['remaining_case_ids'], ['case-3', 'case-4'])
            self.assertEqual(summary['stop_reason'], 'CONSECUTIVE_OPERATIONAL_ERRORS')

    def test_evaluation_can_bound_top_k_without_changing_default(self):
        self.assertEqual(runner.suggestion_payload({'question': 'Chính sách'}, 4), {'customQuery': 'Chính sách', 'topK': 4})
        with self.assertRaises(ValueError):
            runner.suggestion_payload({'question': 'Chính sách'}, 0)

    def test_spacing_delays_new_cases_without_retrying_previous_requests(self):
        current = [12.0]
        sleeps = []
        def sleep(seconds):
            sleeps.append(seconds)
            current[0] += seconds
        self.assertEqual(runner.space_requests(10.0, 65.0, lambda: current[0], sleep), 75.0)
        self.assertEqual(sum(sleeps), 63.0)
        self.assertTrue(all(seconds <= 30 for seconds in sleeps))

    def test_citation_http_failure_does_not_erase_generation_decision(self):
        from urllib.error import HTTPError
        class BrokenPreview:
            def call(self, path):
                raise HTTPError('http://localhost/preview', 404, 'missing', {}, None)
        response = {'id': 77, 'outcome': 'SUGGESTED', 'answerText': 'Policy', 'citations': [{'kbChunkId': 1}]}
        keys, invalid, errors = runner.check_citations(BrokenPreview(), response, {}, {})
        self.assertEqual(errors, 1)
        self.assertEqual(invalid, 0)
        self.assertEqual(response['id'], 77)
        self.assertTrue(runner.score({'expected_action': 'ANSWER'}, response, keys)['decision_correct'])

    def test_intake_subject_does_not_leak_case_id_or_action(self):
        case = {'id': 'CPS-QA-050', 'question': 'Câu hỏi?', 'expected_action': 'FALLBACK', 'reference_answer': 'SECRET'}
        payload = runner.intake_payload(case, 'neutral-run')
        self.assertEqual(payload['description'], 'Câu hỏi?')
        self.assertEqual(payload['subject'], 'RAG synthetic evaluation')
        self.assertNotIn('CPS-QA', str(payload))
        self.assertNotIn('FALLBACK', str(payload))
        self.assertNotIn('SECRET', str(payload))

    def test_preflight_refuses_extra_eligible_live_kb(self):
        import json
        from pathlib import Path
        articles = [json.loads(line) for line in (Path(__file__).resolve().parents[1] / 'data/cellphones/kb/articles.jsonl').read_text(encoding='utf-8').splitlines()]
        class FakeApi:
            def call(self, path):
                items = [dict(a, currentPublishedVersionId=i + 1, versions=[{'id': i + 1, 'status': 'PUBLISHED', 'content': a['content']}]) for i, a in enumerate(articles)]
                items.append({'articleCode': 'EXTRA', 'accessScope': 'PUBLIC', 'currentPublishedVersionId': 99, 'versions': [{'id': 99, 'status': 'PUBLISHED', 'content': 'Extra content'}]})
                return {'items': items, 'totalPages': 1}
        with self.assertRaises(ValueError):
            runner.locked_sources(FakeApi())

    def test_provider_mode_is_checked_before_creating_tickets(self):
        config = {'preprocessModel': 'gemini:gemini-model', 'answerModel': 'openai-compatible:deepseek-model'}
        with self.assertRaises(ValueError):
            runner.check_mode(config, 'mock')
        runner.check_mode(config, 'real')
        with self.assertRaises(ValueError):
            runner.check_mode(dict(config, answerModel='mock:mock-answer-v1'), 'real')

    def test_preflight_reads_actual_items_page_contract(self):
        import json
        from pathlib import Path
        articles = [json.loads(line) for line in (Path(__file__).resolve().parents[1] / 'data/cellphones/kb/articles.jsonl').read_text(encoding='utf-8').splitlines()]
        class FakeApi:
            def call(self, path):
                return {'items': [dict(a, currentPublishedVersionId=i + 1,
                    versions=[{'id': i + 1, 'status': 'PUBLISHED', 'content': a['content']}]) for i, a in enumerate(articles)], 'totalPages': 1}
        locks, versions = runner.locked_sources(FakeApi())
        self.assertEqual(len(locks), 18)
        self.assertEqual(set(versions), {'CPS-DOI-TRA', 'CPS-GIAO-HANG'})

    def test_rejects_remote_or_credentialed_backend(self):
        for url in ('https://example.com/api/v1', 'http://localhost.evil/api/v1',
                    'http://user:pass@localhost/api/v1', 'file:///tmp/api',
                    'http://0.0.0.0/api/v1'):
            with self.subTest(url=url), self.assertRaises(ValueError):
                runner.validate_base(url)

    def test_accepts_only_loopback(self):
        for host in ('localhost', '127.0.0.1', '[::1]'):
            self.assertEqual(runner.validate_base(f'http://{host}:8080/api/v1/'), f'http://{host}:8080/api/v1')

    def test_local_api_does_not_inherit_system_proxy(self):
        from unittest.mock import patch
        from urllib.request import ProxyHandler
        with patch.dict('os.environ', {'HTTP_PROXY': 'http://proxy.example:9999', 'http_proxy': 'http://proxy.example:9999', 'NO_PROXY': '', 'no_proxy': ''}):
            client = runner.Api('http://localhost:8080/api/v1')
            self.assertFalse(any(isinstance(h, ProxyHandler) and h.proxies for h in client.opener.handlers))

    def test_dataset_hash_accepts_crlf_but_rejects_content_change(self):
        import hashlib
        import json
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as folder:
            cases = Path(folder) / 'cases.jsonl'
            report = Path(folder) / 'validation.json'
            raw = b'{"question":"hello"}\n'
            cases.write_bytes(raw.replace(b'\n', b'\r\n'))
            report.write_text(json.dumps({'passed': True, 'cases': 1, 'dataset_sha256': hashlib.sha256(raw).hexdigest()}))
            self.assertEqual(runner.load_cases(cases, report), [{'question': 'hello'}])
            cases.write_bytes(b'{"question":"changed"}\n')
            with self.assertRaises(ValueError):
                runner.load_cases(cases, report)

    def test_request_contains_question_only_not_labels(self):
        case = {'question': 'Chính sách?', 'reference_answer': 'SECRET', 'evidence': ['SECRET']}
        self.assertEqual(runner.suggestion_payload(case), {'customQuery': 'Chính sách?', 'topK': 10})

    def test_partial_evidence_does_not_pass_all_groups(self):
        case = {'expected_action': 'ANSWER', 'required_evidence_groups': [['A#0', 'A#1'], ['B#2']]}
        result = runner.score(case, {'outcome': 'SUGGESTED'}, ['A#1'])
        self.assertTrue(result['decision_correct'])
        self.assertEqual(result['evidence_groups_found'], 1)
        self.assertFalse(result['all_evidence_groups_found'])

    def test_failed_provider_is_not_correct_business_fallback(self):
        result = runner.score({'expected_action': 'FALLBACK'}, {'outcome': 'FAILED'}, [])
        self.assertTrue(result['operational_error'])
        self.assertFalse(result['decision_correct'])

    def test_clarification_mapping_and_no_fake_evidence(self):
        result = runner.score({'expected_action': 'ASK_CLARIFICATION'}, {'outcome': 'CLARIFICATION_REQUIRED'}, [])
        self.assertTrue(result['decision_correct'])
        self.assertIsNone(result['all_evidence_groups_found'])

    def test_summary_does_not_call_mock_results_answer_accuracy(self):
        rows = [dict(runner.score({'expected_action': 'ANSWER'}, {'outcome': 'FAILED'}, []), latency_ms=123)]
        summary = runner.summarize(rows, 'mock')
        self.assertEqual(summary['operational_errors'], 1)
        self.assertEqual(summary['decision_accuracy'], 0)
        self.assertTrue(summary['manual_content_review_required'])
        self.assertNotIn('answer_accuracy', summary)

    def test_exact_quote_requires_locked_chunk(self):
        chunk = {'versionId': 2, 'chunkIndex': 0, 'content': 'chính sách đầy đủ', 'isActive': True}
        citation = {'kbVersionId': 2, 'articleCode': 'A', 'excerpt': 'chính sách'}
        import hashlib
        lock = {'A#0': hashlib.sha256(chunk['content'].encode()).hexdigest()}
        self.assertEqual(runner.verify_citation(citation, chunk, lock), 'A#0')
        self.assertIsNone(runner.verify_citation(citation, dict(chunk, content='nội dung đã đổi'), lock))
        self.assertIsNone(runner.verify_citation(dict(citation, excerpt='bịa đặt'), chunk, lock))
        self.assertIsNone(runner.verify_citation(citation, dict(chunk, isActive=False), lock))


if __name__ == '__main__':
    unittest.main()
