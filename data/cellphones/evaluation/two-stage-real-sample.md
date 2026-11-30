# Two-stage RAG evaluation

Mode: real. Cases: 5.
Decisions matching labels: 2/5. Operational errors: 3.

These are decision/citation checks, not a semantic answer-quality score. Manual review is required.

| Case | Expected | Outcome | Reason | Cited groups |
|---|---|---|---|---|
| CPS-QA-001 | ANSWER | FAILED | AI_SERVICE_ERROR | 0/1 |
| CPS-QA-021 | ANSWER | FAILED | AI_SERVICE_ERROR | 0/1 |
| CPS-QA-030 | ANSWER | FAILED | AI_SERVICE_ERROR | 0/3 |
| CPS-QA-032 | ASK_CLARIFICATION | CLARIFICATION_REQUIRED | QUERY_NEEDS_CLARIFICATION | 0/1 |
| CPS-QA-048 | FALLBACK | FALLBACK_TO_AGENT | OUT_OF_AUTO_SCOPE | 0/0 |
