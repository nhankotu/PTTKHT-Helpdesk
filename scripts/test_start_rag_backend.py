import os
from pathlib import Path
import shutil
import subprocess
import unittest


@unittest.skipUnless(shutil.which('powershell'), 'PowerShell launcher is Windows-specific')
class RagLauncherTest(unittest.TestCase):
    def test_gemini_groq_pairs_credentials_with_endpoint_and_clears_deepseek_options(self):
        env = dict(os.environ, GEMINI_API_KEY='sentinel-google', GROQ_API_KEY='sentinel-groq',
                   DEEPSEEK_API_KEY='sentinel-deepseek', AI_OPENAI_API_KEY='sentinel-old', AI_OPENAI_THINKING_MODE='disabled')
        script = Path(__file__).resolve().parent / 'start-rag-backend.ps1'
        result = subprocess.run(['powershell', '-NoProfile', '-File', str(script), '-Mode', 'gemini-groq', '-CheckOnly'],
                                env=env, text=True, capture_output=True, timeout=20)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('gemini:gemini-3.5-flash-lite', result.stdout)
        self.assertIn('openai-compatible:openai/gpt-oss-120b', result.stdout)
        self.assertIn('https://api.groq.com/openai/v1', result.stdout)
        self.assertIn('thinking=unset', result.stdout)
        self.assertNotIn('sentinel-', result.stdout + result.stderr)


if __name__ == '__main__':
    unittest.main()
