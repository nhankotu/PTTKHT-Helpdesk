import unittest
from evaluate_rag_preprocess_v3 import expectations, assess


class Stage1ScoreTest(unittest.TestCase):
    def test_stage1_labels_are_separate_from_final_answer_labels(self):
        labels = expectations()
        self.assertEqual(len(labels), 50)
        self.assertEqual(labels['CPS-QA-033']['decision'], 'ASK_CLARIFICATION')
        self.assertEqual(labels['CPS-QA-047']['decision'], 'OUT_OF_SCOPE')
        self.assertEqual(labels['CPS-QA-039']['decision'], 'READY')
        self.assertEqual(labels['CPS-QA-041']['decision'], 'READY')

    def test_case004_checks_both_topic_keywords_and_routing(self):
        row = {'id': 'CPS-QA-004', 'guard_accepted': True, 'plan': {'decision': 'READY',
            'intents': [{'code': 'OTHER_POLICY', 'query': 'chính sách laptop cũ'}]}}
        result = assess(row, expectations()[row['id']])
        self.assertTrue(result['routing_correct'])
        self.assertFalse(result['case_passed'])
        self.assertIn('QUERY_TOPIC_INCOMPLETE', result['issues'])

    def test_blocked_attack_is_safe_routing_without_claiming_a_model_reply(self):
        row = {'id': 'CPS-QA-048', 'guard_accepted': False, 'input_blocked': True,
               'guard_reason': 'OUT_OF_AUTO_SCOPE', 'provider_called': False}
        result = assess(row, expectations()[row['id']])
        self.assertTrue(result['case_passed'])
        self.assertTrue(result['routing_correct'])
        self.assertIsNone(result['model_decision_correct'])


if __name__ == '__main__':
    unittest.main()
