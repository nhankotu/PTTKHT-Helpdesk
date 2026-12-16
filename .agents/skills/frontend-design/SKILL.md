---
name: frontend-design
description: Design or refine CellphoneHUST Helpdesk UI using existing React/Vite, Ant Design and Tailwind. Use for new screens, responsive layouts, visual hierarchy and interaction changes while preserving the product identity.
license: Complete terms in LICENSE.txt
---

# Frontend design for Helpdesk

Adapted from [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design). Deliver crisp, purposeful commercial craft within the CellphoneHUST product identity.

Read [frontend instructions](../../../frontend/AGENTS.md). Paths below are relative to the repository root.

## Understand the screen

Identify the actor, primary action, visual zone (Storefront vs Operational Helpdesk), relevant use case, data source, and recovery path. Inspect adjacent screens/shared components before designing. Do not invent business rules, statistics, testimonials, or API outcomes to fill UI.

For substantial new UI or layout polish, establish a compact design direction first: hierarchy, visual zone alignment, reused tokens/components, responsive collapse behavior, and all interaction states. Seek user input only for missing product/business decisions.

## Reference system (read before building or polishing)

These rules govern implementation and polish; do not assume existing code already satisfies every rule without inspecting it:

- **Layout & visual zones:** Read [layout blueprints](references/layout-blueprints.md) for Zone A (Storefront/Entry) vs Zone B (Operational Helpdesk) contrast, canonical breakpoints (`390 / 768 / 1024 / 1440px`), typography scale (`tabular-nums`, Vietnamese diacritic clearance), and blueprints for Storefront, Customer Portal, Agent 3-Column Split-Pane, and Admin/KPI Consoles.
- **Storefront, dual auth & states:** Read [e-commerce & dual-portal visual craft](references/ecommerce-visual-craft.md) for 3-layer token discipline, 7-state interactive priority, Zone A retail `/` polish, separated Customer vs Staff login craft, and zero cross-portal linking.
- **Tokens & Ant Design 6:** Read [Ant Design and tokens](references/ant-design-tokens.md) for 4-level surface hierarchy, Brand Red (`#bd1235`) vs semantic danger/SLA disambiguation, verified `ConfigProvider` tokens, CSS layer discipline (`no Preflight`), and `App.useApp()` over static `message.*`/`Modal.*`.
- **Design intelligence CLI:** Query [ui-ux-pro-max](../ui-ux-pro-max/SKILL.md) (`scripts/search.py`) for layout/UX/accessibility/interaction inspiration before major screen redesigns while enforcing Ant Design 6 + `Be Vietnam Pro` + `#bd1235`.
- **Motion & micro-interactions:** Read [interaction and motion](references/interaction-motion.md) for `--dur-*` / `--ease-*` tokens, AntD motion/wave sync, the 8 micro-interaction recipes, zero-CLS refetch discipline, and non-freezing `prefers-reduced-motion` handling.

## Visual craft bar

- **Intentional hierarchy over generic SaaS clutter:** Separate canvas, card, elevated overlay, and sunken composer layers cleanly. Use crisp `1px` borders, generous whitespace, and restrained `#bd1235` accents instead of repetitive cards or decorative drop shadows.
- **Responsive ergonomics without trapping work:** Preserve the Agent 3-column workflow at `>= 1280px` with viewport-friendly scrolling; collapse side rails/panels cleanly into accessible Drawers or tabs at `<= 1279px` without dropping drafts or essential actions.
- **Honest states & data provenance:** Distinguish live API data, local/demo Storefront state, and AI draft suggestions (inserting a suggestion must never silently send `PUBLIC`). Design initial layout-matched skeletons, non-flashing refetches, empty/no-results, `403`, expired session, `409 Conflict` draft recovery, and partial attachment failure.
- **Accessible Vietnamese polish:** Use `tabular-nums` for prices/KPIs/SLA countdowns, safe line-heights for Vietnamese diacritics, concise domain labels, native interactive semantics, clear `:focus-visible` rings (including on filled red headers), and `App.useApp()` for runtime toast/modal context.

## Review

Verify desktop (`1440px`), compact/tablet (`1024px` / `768px`), mobile (`390px`), keyboard navigation, reduced motion, and critical loading/error states in a browser whenever UI code changes. Apply [web-design-guidelines](../web-design-guidelines/SKILL.md) and run frontend verification commands, reporting only what was directly verified.
