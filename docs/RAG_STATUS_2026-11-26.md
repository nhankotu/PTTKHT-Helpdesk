# RAG local status — 26/11/2026

**Current configuration:** Gemini `gemini-3.5-flash-lite` for preprocessing → Groq-hosted `openai/gpt-oss-120b` for evidence selection. This replaces the unfunded DeepSeek stage; the DeepSeek results below are historical. Use `scripts/start-rag-backend.ps1 -Mode gemini-groq`, with `GEMINI_API_KEY` and `GROQ_API_KEY` in ignored root `.env`.

The [five-case Gemini/Groq sample](../data/cellphones/evaluation/two-stage-gemini-groq-sample.md) completed: one suggestion, one clarification and three fallbacks, zero operational errors and zero invalid citations. Two plans were rejected by G1; using different model families does not remove contract/relevance failures. The full run completed all 50 unique cases with topK=4, prompt `two-stage-v1.1`, 8-second case spacing and a 65-second cooldown after stage 2. Reports checkpoint each case and stop after three consecutive operational failures; no provider retry/substitution occurs.

## Completed Gemini → Groq evaluation

See the [50-case report](../data/cellphones/evaluation/two-stage-gemini-groq-full.md), [summary](../data/cellphones/evaluation/two-stage-gemini-groq-full-summary.json), and [confusion/usage analysis](../data/cellphones/evaluation/two-stage-gemini-groq-full-analysis.json).

Decisions matched the frozen labels in **23/50 cases (46%)**. This is decision matching, not semantic answer correctness. Physical API outcomes: 12 SUGGESTED, 5 CLARIFICATION_REQUIRED, 31 FALLBACK_TO_AGENT and 2 FAILED.

| Expected action | Cases | Matching decision | Other outcomes |
|---|---:|---:|---|
| ANSWER | 30 | 10 | 18 fallback, 1 clarification, 1 operational error |
| ASK_CLARIFICATION | 10 | 4 | 4 fallback, 2 suggestions |
| FALLBACK | 10 | 9 | 1 operational error |

There were 14 QUERY_PLAN_INVALID runs, 15 OUT_OF_AUTO_SCOPE, 1 RAG_OUTPUT_INVALID and 1 NO_RELEVANT_KB. Counts are reasons across the whole run, including some cases where fallback matched the expected action; they are not all semantic errors. Of the 27 decision mismatches, 12 involved QUERY_PLAN_INVALID and 9 involved OUT_OF_AUTO_SCOPE, making preprocessing/fact provenance/scope decisions the first improvement target. The single output-contract rejection was blocked; its generic code does not identify the exact violated check. No guard was weakened.

Both operational errors were in Gemini stage 1: CPS-QA-010 hit the 5-second timeout, CPS-QA-047 returned HTTP 503. **No Groq HTTP quota errors were recorded.** Groq ran in 15 stages and reported 45,414 input plus 9,056 output tokens (54,470 total for this batch). Gemini ran in 49 stages; reported usage is 28,889 input and 5,368 output tokens, with two stage usages unknown. Whole-run cost/total token usage therefore remains unknown; do not count missing usage as zero.

All returned citations passed source/version/hash checks; this does not prove relevance or answer completeness. Across the 30 expected ANSWER cases, returned citations covered 9/34 required evidence groups. The legacy aggregate metric includes clarification cases, which intentionally need no citations, so it must not be presented as answer accuracy. Human semantic review is still required.

Next work should improve the Gemini output contract and exact fact provenance, investigate scope false negatives on policy questions, and then repeat with fixed settings plus independent holdout families. Different model families alone did not produce a reliable RAG. Vector retrieval should not be added as a substitute for fixing plans rejected before retrieval. Historical mock/top-10 results use different settings and cannot establish a provider quality ranking.

## Runtime and agent workspace

MySQL local is healthy; Flyway versions 1–5 are successful. The reviewed corpus remains two PUBLIC/PUBLISHED articles, 18 chunks; importer reused article/version IDs 1 and 2. HTTP smoke confirmed successful policy suggestions, clarification and fallback; replay returns the same run, changed payload with the same key returns 409, and missing key returns 400.

Frontend `/agent/tickets` provides authorized ticket browsing, clearly separated PUBLIC/INTERNAL messages, suggestion creation, clarification/fallback/failure states, history, source excerpts/full previews, copy after source revalidation and feedback. No auto-send. API refresh and replay remain bound to the original login session; pending copy is aborted on ticket/run/session changes. Inactive source previews are rejected. Known bundle-size and pre-existing lint warnings remain; new agent code has no lint warnings.

## Evaluation evidence

- [Mock run](../data/cellphones/evaluation/two-stage-mock.md): 50 requests through the production HTTP pipeline, 30/50 decisions matching labels, zero operational errors and zero invalid source/hash citations. 26/48 expected citation groups found; 21 cases contain all required citation groups. This measures the deterministic fixture, not Gemini/DeepSeek quality.
- The first mock run had 19 RAG_OUTPUT_INVALID outcomes caused by extractive fixture quotes containing link/comparison markup. An 18-section corpus regression reproduced the defect; exact contiguous safe spans fixed it without weakening production guards. Wrong mock clarification/fallback decisions and numeric-plan rejection remain fixture limitations; do not tune production behavior to mimic labels.
- [Real sample](../data/cellphones/evaluation/two-stage-real-sample.md): CPS-QA-001/021/030/032/048, Gemini `gemini-3.5-flash-lite` then DeepSeek `deepseek-flash`. One correct clarification, one input-gate fallback, three operational failures; no successful grounded answer. Do not interpret 2/5 matching decisions as model answer accuracy.
- An independent minimal protocol probe returned Gemini HTTP 200 with STOP/one text part, and DeepSeek HTTP 402. [DeepSeek documents 402 as insufficient balance](https://api-docs.deepseek.com/quick_start/error_codes/). A separate two-case diagnosis with new request keys and safe audit reproduced `INVALID_JSON` on CPS-QA-021; CPS-QA-030 returned a parsed plan rejected by G1 (`QUERY_PLAN_INVALID`). Both stopped before stage 2. Guards were preserved; model contract quality remains to improve and verify. Full 50-case paid evaluation and semantic review remain pending provider readiness.
- Real sample audit reports 1,190 input and 174 output tokens for two successful stage responses; three stage usages are unknown. Total usage/cost remain unknown. No provider response bodies or secrets are exported.

Reports now require exact live corpus, validated case hash, neutral ticket subjects, no reference-answer/label/ID in model context, no system proxy, no redirects and no POST retries. Citation-preview failure is accounted separately from generation outcome. Historical retrieval reports are preserved.

## Next run

1. Use GEMINI_API_KEY and GROQ_API_KEY in ignored root `.env`; DeepSeek balance is no longer a prerequisite for the selected pipeline.
2. Start `scripts/start-rag-backend.ps1 -Mode gemini-groq`; it reads `.env` without displaying values.
3. Run the five-case sample using a new report directory; export audit and diagnose any failure before proceeding. For free limits, use `--top-k 4 --interval-seconds 8 --answer-cooldown-seconds 65`.
4. Run all 50 cases with the same parameters, then have a human review required facts, forbidden claims, clarification fields and citation relevance. Add independent holdout families before making general quality claims. An incomplete run has remaining IDs and a stop reason; do not interpret it as 50 completed cases.

All raw per-case artifacts and screenshots stay in `.work/rag-evaluation` and `frontend/test-results`; summaries are linked above. No commit or push was made.

Frontend verification: 17 Vitest tests and 12 Playwright scenarios passed, including the real local mock API, mobile layout, revoked sources, cancelled copy and stable retry keys. Production build passed. Current provider pair also passed read-only desktop/mobile browser checks without generating another suggestion. Python: 42 tests passed, including launcher credential pairing, source locks, dataset integrity, HTTP/proxy behavior, pacing, partial checkpoints/error stop, scoring and nullable token accounting. Complete backend suite after prompt v1.1: 96 tests, zero failures/errors/skips; log `backend/target/rag-groq-v11-verified.log`.
