---
name: helpdesk-frontend-testing
description: Select, write and run focused Vitest and Playwright regression tests for CellphoneHUST Helpdesk frontend flows, including mocked API behavior, real integration prerequisites, async races and role/ticket boundaries. Use when fixing functional bugs, changing user flows or verifying UI in a browser.
---

# Helpdesk frontend testing

Project-authored workflow based on the repository's existing test setup. Read [frontend instructions](../../../frontend/AGENTS.md). Paths and commands below assume the repository root unless a working directory is specified.

## Choose the smallest useful verification

Inspect frontend/package.json, frontend/vitest.config.ts, frontend/playwright.config.ts and the tests covering the changed flow. Verify observable behavior or a real regression, rather than copying implementation statements into assertions. A copy/style-only change usually needs existing checks and targeted visual/keyboard inspection, not a new test.

| Change | Preferred coverage |
| --- | --- |
| Schema, mapping, session or API adapter behavior | Existing Vitest pattern with controlled inputs/transport |
| Form interactions, navigation, focus, composer or UI recovery | Playwright with deterministic API responses |
| Actual authorization, persistence, backend validation or API compatibility | Local real API integration test; UI mocks cannot prove these |
| Responsive/visual change | Relevant browser flow at wide and narrow widths, plus keyboard/text zoom when affected |

Vitest currently runs src/**/*.test.ts in a node environment. Do not assume DOM globals, React Testing Library or a component-test runner are installed. Use existing adapter/schema patterns or Playwright for browser behavior; propose additional tooling only when the task justifies it.

## Separate mock and real API tests

- frontend/e2e/helpdesk-workflows.spec.ts intercepts the API for Customer/Agent/Admin workflows. It can verify UI decisions and outgoing payloads, not actual backend access enforcement.
- frontend/e2e/entry.spec.ts mixes mocked/race/offline/UI cases with a test named "real registration, restored session, logout, duplicate registration and login". That real test requires local backend/MySQL and creates account data.
- Read current route handlers and fallthrough before running a selection; names alone do not guarantee isolation. Mock every endpoint used by a new mock-only flow and fail/report unexpected requests instead of silently calling a real backend. Do not rewrite unrelated existing fixtures for a narrow change.
- Use synthetic users/tickets/messages. Set up a fresh browser context/session per case and avoid order-dependent tests. Verify no real account or production service is targeted by any unmocked write.

## Design deterministic scenarios

Derive expected behavior from the relevant use case and contract. Select cases proportional to the touched flow:

- Auth: expired session/offline recovery, concurrent refresh, logout while a read is pending, and a late old login response after a newer session. Assert the active identity and visible data rather than just token existence.
- Ticket/composer: outgoing PUBLIC/INTERNAL payload and visible controls, version sent, duplicate-submit prevention, draft retained on error, and conflict recovery without an automatic overwrite. A generic 409 must not be mistaken for an optimistic-lock conflict.
- Async switching: delay ticket A's response, navigate to B, then release A. Assert B's content/draft and operation identity remain correct.
- Partial success: message/intake succeeds but attachment fails; preserve the successful operation and expose attachment recovery without sending a duplicate public message.
- AI/KB: citations/fallback/unavailable source; inserting a suggestion changes the draft and does not send a public message. Test configured automatic-reply behavior separately if that is the changed flow.
- Access: test the specific customer/staff/team boundary changed. To assert restricted content is not rendered, ensure the fixture actually contains distinguishable restricted content or a denial response as appropriate; an empty fixture proves nothing about filtering. Keep backend enforcement assertions in real integration tests.
- Reports/SLA: distinguish missing/failed data from zero results and display authoritative metric/status/time values. Control time when testing time-dependent UI.

Use accessible role/label locators and web-first assertions. Avoid CSS-class snapshots, arbitrary sleep/waitForTimeout and pixel assertions for functional tests. Coordinate delayed responses with explicit request gates; do not increase retries/timeouts to mask a race. Ensure fixtures satisfy the real response contract and match relevant enum/status codes.

## Execute and report

From frontend/:

```text
npm test -- src/shared/api/client.test.ts
npm run test:e2e -- e2e/helpdesk-workflows.spec.ts
npm run test:e2e -- e2e/entry.spec.ts --grep "real registration"
```

These are selection examples, not instructions to run every test for every task. Run relevant tests while developing; use npm run lint, npm test and npm run build for the frontend code completion checks. Playwright can start Vite using the configured webServer; real API cases additionally need the local backend/MySQL. Do not start or mutate unrelated services when only mocked browser coverage is needed. Missing browser binaries/environment are blockers to report, not passing checks.

For a reproduced bug, demonstrate the regression case fails before the fix when practical, then passes after. For browser review, inspect the changed interaction, relevant error state and responsive behavior; a screenshot alone does not prove keyboard or submission behavior.

Report the exact test selection, result and whether API responses were mocked or real. Distinguish pre-existing failures, unavailable prerequisites and unverified behavior. Do not claim backend isolation, AI quality or server SLA correctness from mocked UI tests.
