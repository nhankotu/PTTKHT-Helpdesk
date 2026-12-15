---
name: frontend-design
description: Design or refine CellphoneHUST Helpdesk UI using existing React/Vite, Ant Design and Tailwind. Use for new screens, responsive layouts, visual hierarchy and interaction changes while preserving the product identity.
license: Complete terms in LICENSE.txt
---

# Frontend design for Helpdesk

Adapted from [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design). Preserve intentional design, thoughtful copy, hierarchy and self-review within this existing product.

Read [frontend instructions](../../../frontend/AGENTS.md). Paths below are relative to the repository root.

## Understand the screen

Identify the actor, primary action, relevant use case, data source and recovery path. Inspect adjacent screens/shared components before choosing a layout. Do not invent business rules, statistics, testimonials or successful API outcomes to fill the design.

For substantial new UI, describe a compact design direction: hierarchy, reused tokens/components, responsive layout and required states. Proceed with established conventions for routine choices; seek input only for missing material product decisions.

## Design within the existing system

When changing component styling, themes or shared visual values, read [Ant Design and tokens](references/ant-design-tokens.md). For hover, press/focus feedback, transitions or loading polish, read [interaction and motion](references/interaction-motion.md). These are implementation rules; they do not mean the application already implements every effect.

- Reuse Ant Design, Ant Design Icons and shared components. Theme tokens live in frontend/src/app/providers.tsx; global styles/brand tokens live in frontend/src/styles/globals.css.
- Keep Be Vietnam Pro, the established palette and consistent spacing. Add tokens for real repeated needs. Preserve Tailwind theme/utilities without enabling Preflight.
- These are defaults for ordinary changes. Follow an explicit redesign brief within its scope rather than treating existing visual choices as immutable.
- Customer screens should make support entry, knowledge search and ticket progress clear. Staff screens should support efficient queue selection, conversation and ticket controls. Preserve the three-column Agent workflow on wide screens; reflow or use accessible panels on narrow screens without losing drafts or essential actions.
- Use spacing, grouping, typography and contrast for hierarchy. Avoid decorative dashboards, oversized marketing sections in operational screens, repetitive cards and distracting motion.
- Make PUBLIC/INTERNAL mode, priority and SLA state readable using text plus visual cues. Color must not be the only signal; brand colors must not obscure status meaning.
- Keep concise Vietnamese labels and established domain terms consistent across controls and feedback.

## Design the complete interaction

Consider loading, no results, first-use empty states, denied access, expired sessions, API failures and success where relevant. Preserve drafts/selections on recoverable errors and explain the next step.

Handle long ticket titles, messages, filenames, citations and narrow viewports. Allow deliberate table scrolling without page overflow. Do not truncate necessary information without a way to inspect it.

Preserve native buttons/links, keyboard focus, icon-button names, text zoom and reduced motion. Use confirmation or undo according to consequence; ordinary reversible edits do not need extra approval dialogs.

Clearly distinguish real API data, local/demo content and AI suggestions. Inserting an Agent suggestion must not silently become a public send.

## Review

Compare with the brief and adjacent screens. When possible inspect desktop/narrow layouts and the key pending/error state in a browser. Apply [web-design-guidelines](../web-design-guidelines/SKILL.md) to affected UI and use frontend verification commands for code changes. Report what was actually verified.
