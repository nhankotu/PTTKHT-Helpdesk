---
name: web-design-guidelines
description: Review affected CellphoneHUST Helpdesk UI for accessibility, responsive behavior, usable interactions and business-flow consistency. Use for UI/UX review or focused review after frontend changes.
metadata:
  upstream-author: vercel
  adaptation: helpdesk-ant-design
---

# Helpdesk interface review

Adapted from [Vercel Web Design Guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines). Read [frontend instructions](../../../frontend/AGENTS.md), bundled [interface guidelines](references/command.md), and the project [layout blueprints](../frontend-design/references/layout-blueprints.md), [e-commerce & dual-portal craft](../frontend-design/references/ecommerce-visual-craft.md), [interaction and motion](../frontend-design/references/interaction-motion.md), and [UI/UX Pro Max quick reference](../ui-ux-pro-max/references/quick-reference.md) when reviewing visual hierarchy or motion polish. The snapshot is pinned to upstream commit 434b7f91364665f2f733b310ec54809bf8f37937; do not replace it from the network during ordinary reviews.

## Scope and interpretation

Infer scope from requested files/screens, the current diff or affected user flow. Ask only when scope cannot be inferred. Inspect routes, shared components and API behavior before reporting findings. Implement fixes when requested or part of the current implementation task.

Apply bundled rules with these project adaptations:

- Use React Router Link, native images and existing local fonts. Next.js image/hydration APIs do not apply.
- Keep Vietnamese sentence case/product vocabulary rather than enforcing English Title Case, quote styles or abbreviations.
- Preserve useful autofill; select autoComplete per field instead of blanket-disabling non-auth autofill.
- Inspect Ant Design's actual semantics and rendered behavior where needed. Native/Ant Design keyboard support does not require redundant manual key handlers.
- Assess real contrast/readability using the current theme. Do not add dark mode, media, dependencies or redesigns merely to satisfy unrelated checklist items.
- Use URL state for useful shareable filters/tabs/pagination; drafts, secrets and transient dialogs do not all belong in a URL.
- Evaluate actual list costs before recommending pagination/virtualization. Preserve TanStack Query/React Router instead of adding SWR, nuqs or Next.js.
- Match confirmation/undo to consequences. Ordinary reversible filters, toggles and draft edits do not require confirmation.

## Review the affected flow

- Keyboard: logical tab order, visible/unobscured focus, correct buttons/links, accessible names, modal/drawer focus and return. Preserve the skip link/main landmark. Provide alternatives to gesture-only actions where present.
- Forms: labels, hints, suitable input types/autofill, associated errors, pending feedback and duplicate-submit prevention. Retain input on failure and protect meaningful unsaved work.
- Layout: desktop/narrow screens, text zoom, long Vietnamese titles, URLs, attachments, table overflow and empty data. Do not hide essential ticket actions or lose drafts when changing panels.
- Feedback: loading, no results, permissions, expired sessions, API errors, success and partial success. Announce relevant changes without making the full conversation a noisy live region.
- Business: role/team boundaries; PUBLIC/INTERNAL labels, composer, payload and visibility; no customer exposure of internal notes/restricted KB; conflict recovery; distinct SLA metrics and urgency labels.
- AI/KB: inspectable citations, honest fallback/unavailable/revoked-source states and explicit draft insertion versus public sending. Preserve separately configured backend automatic replies.
- Presentation: existing tokens, icons (`@ant-design/icons` over emoji chrome), typography (`tabular-nums`, Vietnamese diacritic clearance) and date/number helpers; text plus color for status without `#bd1235` brand-red blurring into errors/SLA breaches; visible focus on red headers and dark/slate staff portals; reduced motion that preserves `Spin`/loading clarity (avoid blanket `0.01ms !important` traps) and AntD `motion`/`wave` sync; zero scrollbar jump (`scrollbar-gutter` / table-scoped scroll); and `App.useApp()` over static AntD popups.
- Visual Self-Critique (Browser Pass): for substantial layout or storefront/auth redesign work, inspect live rendered views at `1440px` and `390px` (not just unit/lint pass) to verify hero/card proportion, balanced whitespace, 7-state clarity (`disabled > loading > active > focus-visible > selected > hover > default`), `>= 44×44px` mobile touch targets, zero horizontal overflow, and strict Customer Retail vs Staff Operations separation (zero cross-links or register button on `/staff/login`).

Read the relevant use case/API contract for detailed business criteria. A frontend review does not prove backend authorization or server-side data isolation.

## Report and verify

Order actionable findings by severity. Include file:line, trigger, user impact and concrete correction; distinguish observed bugs from suggestions/unverified risks. Use clickable file links when supported. Subjective style preferences are not defects.

State the files/flows, viewport/interactions and evidence (source, tests or browser). If no actionable issue is found, say so with scope/limits. For fixes follow frontend validation instructions and report unresolved issues honestly.

For browser verification or regression tests, use [helpdesk-frontend-testing](../helpdesk-frontend-testing/SKILL.md). Keep the distinction between mock UI behavior and real backend enforcement explicit.
