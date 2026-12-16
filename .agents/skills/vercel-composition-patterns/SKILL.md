---
name: vercel-composition-patterns
description: Refactor complex CellphoneHUST React components or design reusable component APIs using composition, explicit variants and clear state ownership. Use for proliferating mode props, coupled panels or repeated UI structures; avoid unnecessary abstraction for simple components.
license: MIT
metadata:
  upstream-author: vercel
  adaptation: helpdesk-react-ant-design
---

# Component composition for Helpdesk

Adapted from [Vercel Composition Patterns](https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns). Read [frontend instructions](../../../frontend/AGENTS.md). Bundled rules and REFERENCE.md are upstream examples; the project adaptations below govern their use here.

## Choose a concrete boundary

Identify the actual problem: conflicting modes, repeated markup with divergent behavior, hard-to-test state ownership or unrelated responsibilities inside one component. Extract by responsibility and change pattern, not file length or an arbitrary prop count. Keep a simple component simple.

Use [explicit variants](rules/patterns-explicit-variants.md) when mode combinations permit invalid behavior. Ordinary booleans such as disabled, loading, open and isRead are valid state; do not replace them with a component hierarchy just to avoid booleans.

Prefer children or a small named slot API for variable content. Keep render callbacks when arguments or existing Ant Design APIs require them, such as table cell renderers or form render functions. Do not rewrite library APIs to match the [children example](rules/patterns-children-over-render-props.md).

Use [compound components](rules/architecture-compound-components.md) only when multiple reusable parts genuinely coordinate shared state and callers need to arrange them. Plain props and feature hooks are usually enough for a fixed ticket panel. Keep internal providers private and provide clear errors for use outside their provider.

## State and behavior

- Follow src/features/<feature>/components and hooks for feature-specific extractions. Promote to src/shared only when the behavior is actually shared; avoid a universal ticket/form/modal abstraction.
- Lift state to the nearest owner that needs to coordinate it. Use [state-lift-state](rules/state-lift-state.md) and [state-decouple-implementation](rules/state-decouple-implementation.md) selectively; not every sibling needs a context provider.
- Preserve existing state systems: TanStack Query for server state, the auth provider for sessions, local state for transient UI and React Router for useful URL state. Do not mirror query data into a new composition context.
- Keep customer and staff access/payload boundaries explicit. Shared visual structure must not share restricted data or silently enable PUBLIC sending from an INTERNAL-note component. Use discriminated unions when variants require materially different props.
- Keep drafts associated with ticket/visibility. Avoid accidental remounts from changing keys or component definitions; refetching a version must not erase unsent input unless the flow explicitly requires reset.
- Preserve focus, DOM labels, form ownership and pending/error behavior when splitting JSX. Prefer existing Ant Design components over a second primitive library.

## React version guidance

Verify installed React and type versions before changing APIs. The upstream react19-no-forwardref example is not a requirement to migrate working code: useContext remains valid, and forwardRef compatibility code does not need a blanket rewrite. Use ref-as-prop or use() only when they solve a concrete need and fit installed library types. Do not introduce promises/Suspense or Next.js APIs for a simple context extraction.

## Review and verify

Review caller readability, invalid states, state ownership and compatibility with existing consumers. Keep the refactor scoped; do not change business behavior alongside an extraction unless requested.

Use [helpdesk-frontend-testing](../helpdesk-frontend-testing/SKILL.md) for changed flows. Verify draft preservation, focus and outgoing payloads when extracting ticket/composer controls. Follow frontend checks; a visual match alone does not establish behavioral equivalence.
