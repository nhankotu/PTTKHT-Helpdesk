---
name: vercel-react-best-practices
description: Implement, refactor or review React components, data fetching and client performance in the CellphoneHUST React/Vite Helpdesk. Adapt Vercel guidance to React Router, TanStack Query and Axios without Next.js/server-rendering prescriptions.
license: MIT
metadata:
  upstream-author: vercel
  adaptation: helpdesk-react-vite
---

# React engineering for Helpdesk

Adapted from [Vercel React Best Practices](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices). Read [frontend instructions](../../../frontend/AGENTS.md).

Retain the upstream priority order: avoid unnecessary request waterfalls, control bundle cost, then address demonstrated render bottlenecks.

## Scope upstream guidance

Bundled rules/ and REFERENCE.md remain upstream reference material. Read individual rules relevant to the task; this entrypoint governs adaptation to the project.

| Topic | Apply here | Upstream reference |
| --- | --- | --- |
| Independent requests | Parallelize independent operations, preserve real dependencies | [async-parallel](rules/async-parallel.md), [async-defer-await](rules/async-defer-await.md) |
| Bundle size | Existing React Router lazy routes; native imports or React.lazy when useful | [bundle-conditional](rules/bundle-conditional.md), [bundle-preload](rules/bundle-preload.md) |
| Request deduplication | Existing TanStack Query keys/cache/cancellation; do not add SWR | [client-swr-dedup](rules/client-swr-dedup.md), principle only |
| Renders | Derived state, stable dependencies and component boundaries | [derived-state](rules/rerender-derived-state-no-effect.md), [dependencies](rules/rerender-dependencies.md), [inline-components](rules/rerender-no-inline-components.md) |
| Expensive work | Measure first; memoize/index only where useful | [memo](rules/rerender-memo.md), [index-maps](rules/js-index-maps.md) |

Skip server-* rules, Next.js API routes/Server Actions, RSC cache/serialization, hydration workarounds and next/dynamic. Translate dynamic-import principles to Vite/React. Do not mechanically replace Ant Design barrel imports: inspect installed exports and bundle behavior. Do not install a library solely because an upstream example uses it.

## Data and state

For changes involving contracts, sessions, user/AI content or attachments, read [data-boundaries](references/data-boundaries.md). Keep this focused on the touched flow.

- Reuse feature API modules and frontend/src/shared/api/client.ts. Pass cancellation signals through supported APIs; preserve centralized session/refresh handling.
- Query keys must include response-distinguishing parameters: ticket ID, filters, pagination and team scope as applicable. Follow existing conventions; never reuse customer/staff caches for differently scoped data.
- Preserve configured retry/freshness behavior unless the task justifies a change. Select staleTime/polling by actual freshness needs; do not disable freshness to hide performance problems.
- Invalidate/update affected detail/list/summary queries after successful mutations. Clear or isolate protected caches on identity/session changes through the existing auth lifecycle. Avoid unrelated global invalidation.
- Do not mirror server data into local state unnecessarily. Keep drafts/composer mode separate from cached entities, and preserve drafts during refetch and failed mutation.
- Keep dependent writes sequential: creating a message and uploading its attachment is not an independent-request waterfall. Handle partial success; do not retry an already successful public message when retrying an upload.
- Do not optimistically invent ticket transitions, permissions, SLA outcomes or successful sends. Preserve version-conflict and idempotency behavior.

## Components and forms

Follow the existing feature architecture. Extract meaningful business/API logic without unnecessary layers. Reuse React Hook Form/Zod patterns and contract types; narrow unknown errors and avoid any.

Compute cheap derived values during render. Use effects for synchronization, event handlers for actions and correct dependencies. Avoid blanket memo/useMemo/useCallback; optimize measured or clearly costly work.

Keep conversation/search/form input responsive. Debounce remote search or defer expensive rendering where appropriate; do not delay sends or error feedback.

For large lists, consider server pagination or measured virtualization while preserving keyboard navigation, focus, scroll and message order. A fixed item count alone does not justify virtualization.

## Verify

Follow frontend verification instructions and use [helpdesk-frontend-testing](../helpdesk-frontend-testing/SKILL.md) when adding regression tests or verifying a browser flow. Add meaningful coverage for changed API/cache/validation behavior. State evidence for performance claims; a passing build alone does not demonstrate faster rendering.
