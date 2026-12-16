# Data boundaries for affected Helpdesk flows

Project-authored rules for work involving API contracts, sessions, user/AI content and attachments. Apply the sections relevant to the change; do not expand a small task into a general security audit. Paths below are relative to the repository root.

## Contracts and response meaning

- TypeScript/generated types do not validate runtime JSON. At a boundary where malformed data can cause an incorrect action, use an existing parser/schema or focused validation. Do not add Zod parsing to every response without a concrete need.
- Check request/response shapes against backend/docs/openapi.json, the feature API module and the implementing backend endpoint when they disagree. Report a contract discrepancy; do not hide it with casts or silently broaden every property to optional.
- Keep missing/null, empty data and zero distinct where the domain does. Invalid dates, missing SLA deadlines or unavailable report totals must not appear as a valid timestamp, zero breaches or a successful outcome.
- Use allowedTransitions or equivalent capabilities when provided by the backend, together with role/status rules. Do not manufacture permissions from a status or role label alone.
- Client validation improves feedback; backend validation and authorization remain authoritative. Preserve structured API error details and existing shared helpers.

## Async intent and session boundaries

- Cancel or ignore stale reads after route/filter changes. A late response for ticket A must not overwrite ticket B's draft or details. Check request identity as well as cancellation when the transport cannot reliably cancel.
- For pending writes, retain the submitted ticket ID, payload and relevant version. Avoid reading a newly selected ticket or changed composer mode when a previous write completes. Apply feedback/cache updates to the operation that actually completed.
- On logout, expiry or identity/team changes, ensure protected results cannot remain visible or repopulate the active session from late responses. Reuse the auth/query lifecycle instead of adding a second session store.
- Keep drafts associated with their ticket and visibility mode; switching mode must not silently send a private note publicly. Do not persist customer messages or auth data in new browser storage keys without a task requirement and deliberate lifecycle.
- For idempotent operations, determine key lifetime from the endpoint contract: a retry of the same logical request must not accidentally become a new request; changed/new intent must not silently reuse a key for a different payload. Do not add automatic write retries without checking semantics.

## User and AI content

- Treat messages, KB text, filenames, imported data and AI output as untrusted content. Prefer React text rendering. If the task requires HTML/Markdown rendering, use a reviewed sanitization path and restrict links/protocols rather than injecting raw HTML or evaluating content.
- A citation label or AI answer does not grant access to its source. Fetch citations through authorized API paths, handle unavailable/revoked sources and avoid exposing internal KB to customer routes.
- Do not place tokens, private message bodies or contact details in URLs, console logs, analytics or test artifacts. VITE_* values are public client configuration; never put service credentials there.
- Frontend code must use the existing Helpdesk backend for AI calls. Do not embed provider credentials or bypass authorized backend AI behavior.

## Attachments

- Reuse frontend/src/shared/api/attachments.api.ts for extension/size feedback and authenticated downloads. Browser checks do not prove a file is safe or authorized; do not weaken server enforcement or infer access from possession of an attachment ID.
- Revoke temporary blob URLs when no longer needed and clean up previews on replacement/unmount. Keep attachment failures distinct from an already successful message/intake submission.
- When adding external previews or navigation, validate the source/protocol and preserve access boundaries. Do not automatically execute or embed active uploaded content as a preview.

For changed behavior, choose focused regression cases using [helpdesk-frontend-testing](../../helpdesk-frontend-testing/SKILL.md). These rules describe expected engineering decisions, not claims that the current code already meets every item.
