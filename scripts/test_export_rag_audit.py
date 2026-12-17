import unittest
from export_rag_audit import aggregate_usage


class AuditUsageTest(unittest.TestCase):
    def test_unknown_usage_is_not_counted_as_zero_cost(self):
        rows = [{'stages': {'model1': {'inputTokens': 10, 'outputTokens': 3}, 'model2': {'inputTokens': None, 'outputTokens': None}}}]
        result = aggregate_usage(rows)
        self.assertEqual(result['reported_input_tokens'], 10)
        self.assertEqual(result['unknown_usage_stages'], 1)
        self.assertIsNone(result['total_input_tokens'])

    def test_complete_usage_is_summed_by_stage(self):
        result = aggregate_usage([{'stages': {'model1': {'inputTokens': 10, 'outputTokens': 3}}}, {'stages': {'model2': {'inputTokens': 20, 'outputTokens': 5}}}])
        self.assertEqual(result['total_input_tokens'], 30)
        self.assertEqual(result['total_output_tokens'], 8)


if __name__ == '__main__':
    unittest.main()
