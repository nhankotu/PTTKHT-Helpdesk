# Ant Design and design tokens

Project-authored guidance for consistent styling without adding another design system. Paths are relative to the repository root. Inspect installed component typings/version documentation when an API is uncertain.

## Sources of truth

| Concern | Existing location | Preferred change |
| --- | --- | --- |
| Ant Design palette, controls and component defaults | frontend/src/app/providers.tsx | ConfigProvider global/component theme tokens for shared component behavior |
| Brand typography, CSS variables and Tailwind theme | frontend/src/styles/globals.css | Existing semantic variables/utilities for custom HTML and shared layout |
| Feature-specific visuals | Existing feature/layout CSS and components | Scoped class or supported component style/semantic-slot API |
| Common layout and branding | frontend/src/shared/components | Reuse before creating another shell/header/brand wrapper |

Keep token intent aligned across Ant Design and custom CSS. If a shared brand value changes, inspect both current locations and update the relevant values together. Do not introduce a token-generation pipeline solely to remove a few repeated values.

## Styling decisions

- Reuse Be Vietnam Pro and existing type hierarchy, control heights, radius, spacing and status colors. Create a new semantic token for a recurring role, not a one-off numeric value. Avoid treating current hex values as mandatory when the user explicitly requests a redesign.
- Use ConfigProvider tokens for shared Ant Design state styling instead of repeating hover/disabled CSS in every feature. A component token should affect only the intended component; a global token change needs review across affected screens.
- Prefer supported props, semantic slots or component token APIs over selectors coupled to internal DOM. Verify the API exists in the installed version; do not copy a token name from a different Ant Design release.
- Preserve current CSS layer order (theme, base, antd, components, utilities) and hashed styles. Tailwind theme/utilities are imported without Preflight intentionally. Do not enable a reset, remove hashing, sprinkle !important or escalate selector specificity to fix an isolated conflict.
- Choose a clear owner for a given visual property. Avoid setting the same padding/color in component tokens, inline styles, Tailwind classes and feature CSS simultaneously. Do not convert existing CSS to utilities, or vice versa, without a task benefit.
- Keep status colors semantic: PUBLIC/INTERNAL, urgency, SLA and validation need readable text plus visual cues. Do not map every state to the brand color for aesthetic consistency.
- Avoid blanket overrides such as all .ant-btn or all inputs for a local page change. Scope the change and inspect portals: popups/dialogs may render outside the feature container. Prefer supported popup/semantic styling instead of assuming DOM ancestry.
- Keep responsive layout in CSS where practical; use the existing Ant Design layout/breakpoint tools when behavior requires them. Avoid JS screen-width listeners just to choose spacing.

## Component reuse and verification

Use existing Ant Design primitives before adding wrappers. Extract a wrapper only for repeated product behavior or a useful contract; do not wrap every Button/Input/Table merely to rename it. Use [composition guidance](../../vercel-composition-patterns/SKILL.md) for a reusable component API or a complex extraction.

For theme/token changes, review representative affected controls in default, hover, focus, error, loading and disabled states. Include dialog/dropdown portals, narrow layouts, text zoom and long Vietnamese content where relevant. Follow frontend checks for code changes; token changes can have a wider visual scope than the edited file.
