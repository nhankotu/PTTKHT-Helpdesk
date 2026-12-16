# Frontend engineering workflow

## Stack and architecture

- React + TypeScript strict + Vite; React Router; Ant Design and Ant Design Icons; Tailwind CSS and existing CSS; React Hook Form + Zod; TanStack Query + Axios. Verify installed versions in package.json and the lockfile. Consult version-matching official documentation when an API is uncertain.
- Keep src/app for routing/providers, src/features/<feature> for feature modules, src/shared for shared API/components/utilities, and existing layouts/styles. Extract reusable code when it has a concrete shared purpose.
- Use existing React Router lazy routes for code splitting. This is a client-rendered SPA: Next.js App Router, Server Components, Server Actions, next/* imports and SSR hydration prescriptions do not apply.
- Reuse Ant Design components/icons and shared components. Preserve theme tokens in src/app/providers.tsx, Be Vietnam Pro and styles in src/styles/globals.css. Tailwind imports theme/utilities without Preflight to avoid resetting Ant Design. Do not introduce shadcn/Lucide or replace this setup for routine UI work.
- These defaults preserve the current product; an explicitly requested redesign or migration can change them within the user's scope. Do not treat preservation rules as a reason to refuse an authorized change.
- For layout architecture and responsive blueprints, use [layout blueprints](../.agents/skills/frontend-design/references/layout-blueprints.md) and [e-commerce & dual-portal craft](../.agents/skills/frontend-design/references/ecommerce-visual-craft.md). For shared styling/theme changes and Ant Design 6 tokens, use the [Ant Design/token rules](../.agents/skills/frontend-design/references/ant-design-tokens.md). For hover, focus, transitions and loading polish, use the [interaction/motion rules](../.agents/skills/frontend-design/references/interaction-motion.md). For design intelligence queries and pre-delivery UX checks, use [ui-ux-pro-max](../.agents/skills/ui-ux-pro-max/SKILL.md). For complex component extraction/API design, use [vercel-composition-patterns](../.agents/skills/vercel-composition-patterns/SKILL.md); simple components do not need compound components or extra context.
- Inside routed components under `<AntApp>`, prefer `App.useApp()` (`message`, `notification`, `modal`) over static Ant Design `message.*`/`notification.*`/`Modal.*` calls. Preserve branch navigation/context helpers (such as `StaffNavigation`, `ContextLink`, `returnTo`, or URL filter params) when present.
- Use local state for transient UI, URL parameters for useful shareable filters/pagination, TanStack Query for server data and the existing auth provider for sessions. Add Zustand or other dependencies only for a demonstrated need within scope.

## Requirements and design

1. Identify the actor, user goal, affected screens, API operations and acceptance criteria. Read the relevant use case in ../Thiet_ke/UseCase_Theo_Thanh_Vien/ or consolidated design; inspect current code and backend contracts.
2. Resolve routine visual/technical choices from existing conventions. Ask only for missing decisions materially affecting business behavior; continue independent work while waiting.
3. Read the relevant [project skills](../AGENTS.md). For substantial new UI, briefly establish hierarchy, layout, responsive behavior and required states before building. Small fixes do not require a separate design document.
4. Prioritize customer task completion and staff efficiency. Preserve Vietnamese copy and established vocabulary. Keep Agent workflows usable on narrow screens without losing essential actions or drafts.

## API and business behavior

- Reuse src/shared/api/client.ts and feature API modules, including error helpers, cancellation and session refresh. Do not implement a parallel token-refresh system.
- Check ../backend/docs/openapi.json, generated types in src/shared/api/generated/schema.d.ts and existing DTOs in src/shared/api/types.ts. Reuse suitable types; regenerate with npm run api:types when OpenAPI changes. Do not manually edit generated types or invent endpoints/DTO fields.
- Keep role/status codes aligned with the contract. Route guards support UX; backend authorization remains authoritative. Do not assume ADMIN automatically has every Agent permission.
- Distinguish PUBLIC replies from INTERNAL notes in labels, composer mode and payloads. Customer views must never expose internal notes or restricted KB. Verify visibility rather than relying solely on colors or hidden controls.
- Preserve ticket transitions, required reasons and ticket.version semantics. On an optimistic-lock conflict, retain the draft, explain the conflict and offer refresh/review. Do not silently overwrite or automatically resend with a new version. Distinguish this from other HTTP 409 errors.
- Reuse idempotency behavior where required. Prevent duplicate pending submissions; retry writes only when API semantics make that safe.
- Display authoritative SLA values from the API; distinguish FIRST_RESPONSE and RESOLUTION. Do not redefine pause/reopen/reporting rules in UI code. Reuse shared formatting and the project's display timezone.
- Preserve AI citations, feedback and fallback. In the Agent suggestion flow, inserting a draft does not send a public reply. Preserve separately authorized backend AUTO_REPLY/AUTO_SENT behavior; do not enable new automatic sending as a design improvement.
- Distinguish demo/store/local-only content from live Helpdesk data. Catalog/cart screens do not authorize orders, payments or a commerce backend.
- When touching user/AI content, attachments, auth or API boundaries, read the focused [data-boundary rules](../.agents/skills/vercel-react-best-practices/references/data-boundaries.md). Apply the relevant rules to the affected flow; this does not require an unrelated security audit.

## Implementation and verification

- Separate meaningful business/API logic from JSX using existing modules, schemas and hooks. Avoid any; narrow unknown at boundaries. Reuse React Hook Form/Zod patterns rather than adding duplicate validation systems.
- Implement relevant loading, empty, error and success states. Preserve input on recoverable failure, show actionable errors and invalidate affected queries after successful mutations. Report partial success accurately.
- Review affected UI for keyboard use, labels, visible focus, modal behavior, contrast, long content and responsive overflow. Reuse accessible component semantics before adding custom ARIA or key handlers.
- From frontend/, run npm run lint, npm test and npm run build for frontend code changes. Build already runs tsc -b && vite build; a repeated TypeScript pass is unnecessary.
- Use [helpdesk-frontend-testing](../.agents/skills/helpdesk-frontend-testing/SKILL.md) for regression tests or browser verification. The suite mixes mocked API tests and real integration tests. Inspect selected tests and unhandled requests before deciding whether backend/MySQL is required. Real integration tests may mutate data; never target production. Report skipped checks and missing prerequisites honestly.
- For instruction/skill-only edits, validate frontmatter, references and scope; application builds/E2E are not required.
- Report resulting behavior, affected files, actual verification and unresolved limitations. Do not claim browser verification from source inspection alone.
