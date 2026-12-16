# Phase 0: Domain Brief & Aligned Business Rules (`00-domain-brief.md`)

- **Status:** `APPROVED_WITH_ASSUMPTIONS`
- **Aligned Date:** `2026-12-16`
- **Scope:** Core Helpdesk (`UC00`–`UC08` + Two-Stage RAG + Shared Deployment Readiness Issue #14). E-commerce product/cart/comment APIs are out of scope.
- **Authoritative Spec Precedence:**
  1. Business Rules & Unified Schema: `Thiet_ke/01_Thiet_Ke_Use_Case_Tong_Hop.md`, `Thiet_ke/02_Thiet_Ke_Database_Tong_Hop.md`, `Thiet_ke/helpdesk_unified_schema_mysql.sql` (Flyway `V1`–`V7`).
  2. REST API Contract: `Thiet_ke/04_Hop_Dong_REST_API.md` (with v1 overrides below).
  3. `UC07` AI RAG: `docs/superpowers/specs/2026-11-24-two-stage-rag-design.md`, `docs/superpowers/specs/2026-11-24-model-adapters-design.md`, `backend/docs/RAG_PIPELINE.md` (supersedes legacy `UC07` `AUTO_REPLY` & paraphrased drafts).

---

## 1. Signed-Off Phase 0 Business Decisions

1. **Attachments Flow (`POST /api/v1/attachments`):**
   - Active upload flow is **post-message upload** (`POST /api/v1/attachments?messageId={id}`) matching `attachment.message_id NOT NULL` and Frontend recovery behavior (`DAU_VIEC_GIAO_DIEN.md`), superseding pre-upload `attachmentIds[]` in `04_Hop_Dong_REST_API.md`.
   - Strict ownership, `INTERNAL` visibility isolation, MIME/size validation, and terminal ticket guards remain mandatory on upload and download.

2. **Guest Intake & Tracking (`UC01`):**
   - Any unauthenticated tracking (`GET /api/v1/intake/web-requests/{requestId}`) or upload MUST be protected by an unguessable tracking token or require authenticated `CUSTOMER` ownership.
   - Exposing customer/ticket data via sequential integer `requestId` without auth/token is a `[BLOCKER]` IDOR.

3. **Scope of Automatic Features (`UC07`, `UC03/UC05`):**
   - `UC07` v1 is **agent-assist only** (Two-Stage RAG with mandatory `Idempotency-Key`, `CLARIFICATION_REQUIRED`, extractive quote-only + full-section reconstruction, source fingerprint/revocation redaction; `AUTO_REPLY` deferred in v1).
   - 72h auto-resolve (`WAITING_CUSTOMER -> RESOLVED`), 48h auto-close (`RESOLVED -> CLOSED`), and priority-change SLA recalculation remain explicit acceptance criteria (`AC-26`, `AC-28`) so implementation gaps are surfaced objectively.

4. **Cross-Actor Visibility & Scope (`team_id IS NULL` & `RESOLVED` replies):**
   - `SUPERVISOR` (and `ADMIN`) may view and manually assign unassigned `NEW` tickets with `team_id IS NULL` in `review-queue`; `SUPERVISOR` may assign **only into teams they supervise**.
   - `AGENT` MUST only view/act on tickets assigned to themselves or belonging to their `team_member` teams (**NOT** arbitrary `team_id IS NULL` tickets or other teams' tickets).
   - When a ticket is `RESOLVED` and a customer sends a message via `POST /api/v1/customer/tickets/{id}/messages`, the system MUST either auto-reopen to `IN_PROGRESS` + resume `RESOLUTION` SLA (consistent with UC02 webhook) OR reject cleanly (`422`) directing to `/reopen` — never silently append while keeping status `RESOLVED` and SLA stopped.

5. **Deployment & Environment Scope:**
   - Focus 100% on core Helpdesk (`UC00`–`UC08` + Two-Stage RAG + shared deployment readiness Issue #14), evaluating correctness, security/IDOR, concurrency/transactions, DB/ORM queries, runtime resilience, and basic multi-replica safety (`shedlock`, `outbox_event.locked_until`).
   - Simulated `ChannelAdapter` is accepted for external channels (while still auditing retry/failure isolation).

---

## 2. Cross-Actor Visibility & Scope Matrix

| Resource / Surface | Guest | `CUSTOMER` | `AGENT` | `SUPERVISOR` | `ADMIN` |
|---|---|---|---|---|---|
| `POST /intake/web-requests` | Allowed (`WEB_FORM`, `Idempotency-Key`) | Allowed (auto-fills profile) | N/A | N/A | N/A |
| `GET /intake/web-requests/{id}` | Unguessable tracking token required | Own requests only | `403` | `403` | `403` |
| `/api/v1/customer/tickets/**` | `401` | Own tickets only, `PUBLIC` messages only | `403` | `403` | `403` |
| `/api/v1/tickets/**` | `401` | `403` | Assigned OR own `team_member` teams (**NOT** `team_id IS NULL`) | Supervised teams + unassigned `NEW` (`team_id IS NULL`) | System-wide |
| `INTERNAL` notes & attachments | Hidden | Never visible / `403` download | Visible in ticket scope | Visible in ticket scope | Visible |
| `/api/v1/routing/review-queue` & `/assign` | `401` | `403` | `403` | Supervised teams + `team_id IS NULL`; assign into supervised teams only | All teams |
| `/api/v1/customer/kb/articles` | `PUBLIC` + `PUBLISHED` only | `PUBLIC` + `PUBLISHED` only | Same | Same | Same |
| `/api/v1/kb/**` | `401` | `403` | Read/author own drafts; publish/reject/revoke → `403` | Full KB lifecycle | Full KB lifecycle |
| `/api/v1/tickets/{id}/ai/suggestions` | `401` | `403` | `POST` & `GET` in scope | `POST` & `GET` in scope | `GET` only (`POST` → `403`) |
| `/api/v1/sla/escalations` & `/reports/overview` | `401` | `403` | `403` | Supervised teams only | System-wide or any `teamId` |
| `/api/v1/notifications/**` | `401` | `403` | Own `recipient_id` only | Own `recipient_id` only | Own `recipient_id` only |
