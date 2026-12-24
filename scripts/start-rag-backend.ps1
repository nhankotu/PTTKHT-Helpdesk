param(
    [ValidateSet('mock', 'gemini-groq')][string]$Mode = 'mock',
    [string]$GeminiModel = 'gemini-3.5-flash-lite',
    [string]$GroqModel = 'openai/gpt-oss-120b',
    [switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
# Parse assignments as data. Never invoke .env content as PowerShell code.
$allowedNames = @('GEMINI_API_KEY_2','GEMINI_API_KEY_3','GROQ_API_KEY_2','GROQ_API_KEY_3',
    'GEMINI_API_KEY','GROQ_API_KEY','AI_OPENAI_API_KEY','GEMINI_BASE_URL',
    'DB_HOST','DB_PORT','DB_NAME','DB_USER','DB_PASSWORD','JWT_SECRET','SERVER_PORT')
$localEnv = Join-Path $projectRoot '.env'
if (Test-Path -LiteralPath $localEnv) {
    foreach ($line in Get-Content -LiteralPath $localEnv) {
        if ($line -match '^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$') {
            $settingName = $Matches[1]
            $settingValue = $Matches[2]
            if ($allowedNames -contains $settingName -and -not [Environment]::GetEnvironmentVariable($settingName, 'Process')) {
                if ($settingValue.Length -ge 2 -and (($settingValue.StartsWith('"') -and $settingValue.EndsWith('"')) -or ($settingValue.StartsWith("'") -and $settingValue.EndsWith("'")))) {
                    $settingValue = $settingValue.Substring(1, $settingValue.Length - 2)
                }
                [Environment]::SetEnvironmentVariable($settingName, $settingValue, 'Process')
            }
        }
    }
}
foreach ($settingName in $allowedNames) {
    if (-not [Environment]::GetEnvironmentVariable($settingName, 'Process')) {
        $settingValue = [Environment]::GetEnvironmentVariable($settingName, 'User')
        if ($settingValue) { [Environment]::SetEnvironmentVariable($settingName, $settingValue, 'Process') }
    }
}
$env:AI_PROVIDER = 'mock'
if ($Mode -eq 'mock') {
    $env:AI_RAG_PREPROCESS_PROVIDER = 'mock'
    $env:AI_RAG_ANSWER_PROVIDER = 'mock'
} else {
    foreach ($name in 'GEMINI_API_KEY','GROQ_API_KEY') {
        $keys = foreach ($suffix in '', '_2', '_3') {
            $value = [Environment]::GetEnvironmentVariable("$name$suffix", 'Process')
            if ($value) { $value.Trim() }
        }
        [Environment]::SetEnvironmentVariable($name, ($keys -join ','), 'Process')
    }
    if (-not $env:GEMINI_API_KEY -or -not $env:GROQ_API_KEY) {
        throw 'Configure GEMINI_API_KEY and GROQ_API_KEY in User environment or the ignored root .env file. Values are never printed.'
    }
    $env:AI_RAG_PREPROCESS_PROVIDER = 'gemini'
    $env:AI_RAG_PREPROCESS_MODEL = $GeminiModel
    $env:AI_RAG_ANSWER_PROVIDER = 'openai-compatible'
    $env:AI_RAG_ANSWER_MODEL = $GroqModel
    $env:AI_OPENAI_BASE_URL = 'https://api.groq.com/openai/v1'
    $env:AI_OPENAI_API_KEY = $env:GROQ_API_KEY
    $env:AI_OPENAI_TOKEN_LIMIT_FIELD = 'max_completion_tokens'
    $env:AI_OPENAI_THINKING_MODE = ''
}
Write-Output "RAG mode: $Mode; provider secrets are not displayed."
if ($CheckOnly) {
    Write-Output "preprocess=$($env:AI_RAG_PREPROCESS_PROVIDER):$($env:AI_RAG_PREPROCESS_MODEL)"
    Write-Output "answer=$($env:AI_RAG_ANSWER_PROVIDER):$($env:AI_RAG_ANSWER_MODEL)"
    if ($Mode -ne 'mock') { Write-Output "endpoint=$($env:AI_OPENAI_BASE_URL)" }
    $thinkingLabel = if ($env:AI_OPENAI_THINKING_MODE) { $env:AI_OPENAI_THINKING_MODE } else { 'unset' }
    Write-Output "thinking=$thinkingLabel"
    return
}
Push-Location (Join-Path $projectRoot 'backend')
try {
    & .\mvnw.cmd -B -ntp spring-boot:run '-Dspring-boot.run.profiles=dev'
    if ($LASTEXITCODE -ne 0) { throw 'Backend stopped with a nonzero exit code.' }
} finally { Pop-Location }
