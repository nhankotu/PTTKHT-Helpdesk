import os
import unittest
from unittest.mock import patch
import evaluate_rag_preprocess as experiment


class PreprocessExperimentTest(unittest.TestCase):
    def test_child_has_only_gemini_provider_credential(self):
        with patch.dict(os.environ, {'GEMINI_API_KEY': 'test-gemini-key', 'GROQ_API_KEY': 'test-groq-key',
                                     'DEEPSEEK_API_KEY': 'test-deepseek-key', 'AI_OPENAI_API_KEY': 'test-openai-key'}, clear=True):
            env = experiment.child_environment()
        self.assertEqual(env['GEMINI_API_KEY'], 'test-gemini-key')
        self.assertFalse(any(provider in name.upper() for name in env for provider in ('GROQ', 'DEEPSEEK', 'OPENAI')))

    def test_existing_output_refuses_duplicate_provider_requests(self):
        with patch.object(experiment.OUTPUT.__class__, 'exists', return_value=True), patch.object(experiment, 'prepare') as prepare:
            with self.assertRaisesRegex(ValueError, 'duplicate provider calls'):
                experiment.main()
            prepare.assert_not_called()


if __name__ == '__main__':
    unittest.main()
