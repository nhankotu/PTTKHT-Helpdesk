# Interaction and motion

Project-authored motion language and micro-interaction playbook for CellphoneHUST Helpdesk. Apply to changed UI surfaces; do not decorate every element or add a heavy animation dependency for transitions CSS and Ant Design 6 already handle cleanly.

## Motion token contract

Define shared CSS motion tokens in `frontend/src/styles/globals.css` (when implementing motion polish) and align Ant Design `ConfigProvider` (`6.7.2`) tokens:

| Token | Value | Use for |
| --- | --- | --- |
| `--dur-micro` | `120ms` | Active press feedback, icon tint, focus ring, small chip toggles |
| `--dur-ui` | `170ms` | Hover states, active rail item, tab/mode background tint (`PUBLIC`/`INTERNAL`) |
| `--dur-panel` | `220ms` | Citation quote reveal, inline alert/conflict banner entrance |
| `--dur-overlay` | `260ms` | Modals/drawers (prefer Ant Design built-in transitions) |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Entrances, small reveals, pointer-gated storefront card lift |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` | In-place state changes (`color`, `background-color`, `border-color`) |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Dismissals, collapses, tooltip exit |

- **Ant Design sync:** Align `ConfigProvider` `theme.token` (`motion`, `motionDurationFast`, `motionDurationMid`, `motionDurationSlow`, `motionEaseOut`, `motionEaseInOut`) and `wave={{ disabled: reducedMotion }}` instead of layering conflicting custom `@keyframes` over AntD portals.
- **Explicit properties:** Never use `transition: all` or bare Tailwind `transition` on noisy layout containers; prefer explicit `transition-colors`, `transition-[transform,box-shadow]`, or named CSS properties (`background-color`, `border-color`, `opacity`, `transform`). Avoid bare browser default `ease` on deliberate custom choreography.

## Interaction states

| Element | Default direction | Avoid |
| --- | --- | --- |
| Button | Ant Design hover/active/focus/loading states; `active:scale-[0.98]` (`100ms`) optional on primary controls; keep width & label stable while `loading` | Second CSS animation fighting AntD wave, width jumps when spinner appears, clickable-looking disabled buttons |
| Link / navigation | Clear color, underline, or active pill + accessible focus ring (`:focus-visible`) | Hover-only menus, removing focus outlines, invisible focus on `#bd1235` header |
| Clickable card | Crisp `border-color`/`background-color` shift; subtle `translateY(-2px)` lift gated to Zone A Storefront on hover-capable devices | Lifting dense operational table rows, lifting static informational cards as if clickable |
| Ticket rail item | Active accent bar + tinted container (`150ms var(--ease-standard)`); full row clickable anchor/button | Relying solely on color without clear selected contrast or keyboard focus ring |
| Input / select | Crisp focus-visible and semantic error border, inline hint/error text, stable size | Shaking forms on error, conveying validation only via motion/color |
| Modal / drawer / menu | Ant Design built-in enter/exit choreography, `overscroll-behavior: contain`, focus trap & return | Duplicate CSS keyframes on `.ant-modal`/`.ant-drawer`, delaying input focus for decoration |
| Loading content | Layout-matched `Skeleton` on initial load; keep existing content visible on refetch/filter update | Flashing full-screen skeletons on every refetch, blocking unrelated actions, fake progress |
| Status / feedback | Short entrance (`--dur-panel`) for newly revealed alerts/conflicts; persistent text for failures | Perpetual pulsing SLA/status badges, animation as sole success/error cue |

Hover must always have a keyboard and touch equivalent. Never hide essential ticket actions or info behind hover alone, and never attach a card-level click handler wrapping nested buttons/links.

## Signature micro-interaction playbook

Apply only to touched flows where the interaction benefits clarity and feel:

1. **Composer `PUBLIC` ↔ `INTERNAL` switch:** Smoothly transition container `background-color` and `border-color` (`var(--dur-ui) var(--ease-standard)`) when toggling modes, synchronized with the explicit badge and lock banner so Staff immediately feel mode safety.
2. **Ticket Rail & tab switching:** Highlight active ticket selection with a crisp tinted surface + border/left indicator; keep hover transforms gated behind `@media (hover: hover) and (pointer: fine)` to prevent sticky hover on touch screens.
3. **Tactile press & inline action confirmation:** Use subtle non-layout-shifting feedback (`Đã chèn vào nháp`, disabled pending state while mutating) — never let a button jump width when toggling text or showing a spinner.
4. **New message & AI suggestion arrival:** Apply restrained entrance (`opacity: 0 -> 1`, `translateY(4px) -> 0`, `180ms var(--ease-out)`) strictly to newly mounted items/cards. **Never** replay entrance animations on background polling, window refocus, or `queryClient.invalidateQueries` refetches.
5. **Layout-matched skeletons & calm refetches:** Match initial skeleton blocks to the exact card aspect ratio, column grid, or table row height so content settles with zero layout shift (CLS). During subsequent query refetches, retain current readable data (`placeholderData` / subtle local busy indicator) instead of wiping the pane with a skeleton.
6. **Zone A Storefront card & gallery polish:** On fine-pointer devices, allow gentle card elevation (`translateY(-2px)` + `boxShadowSecondary`) and bounded thumbnail image zoom (`scale(1.03)` inside `overflow: hidden`), active thumbnail border transition, and brief badge feedback when updating cart count.
7. **Zero horizontal scrollbar jump:** Keep `scrollbar-gutter: stable` on root scroll containers and `overflow-x-auto` scoped to Data Table wrappers so opening Drawers/Modals or toggling tabs never nudges page content sideways.
8. **Optimistic-lock (`409`) & error reveal:** Reveal conflict recovery notices smoothly in a reserved or flow-safe slot with `aria-live="polite"`; preserve the user's draft intact and never trigger error shake animations.

## Reduced motion correctness (avoid freezing spinners)

- **Anti-pattern warning:** Never apply blanket `*, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }` (a legacy trap in `globals.css`) because it stops legitimate indeterminate loading indicators (such as Ant Design `.ant-spin-dot`) and makes pending actions appear frozen.
- **Correct reduced-motion behavior under `@media (prefers-reduced-motion: reduce)`:**
  - Set `scroll-behavior: auto`.
  - Disable nonessential transforms (`translateY`, `scale`), entrance stagger, card lifts, and looping shimmer waves.
  - Keep instantaneous or ultra-fast `opacity`/`color` state changes where needed for clarity, keep loading spinners legible (or pair with explicit `"Đang tải…"` copy), and set Ant Design `ConfigProvider` `theme={{ token: { motion: false } }}` + `wave={{ disabled: true }}`.

## Motion scope & library boundary

CSS tokens + Tailwind v4 + Ant Design 6 handle ~90% of required craft with zero JS bundle growth (important while managing the existing ~942 KB main bundle). Keep motion tied separately from API completion: pending locks and duplicate-submit guards last until the request resolves. Only propose installing `motion` (Framer Motion) if a specific UX flow genuinely demands shared-element layout morphing (`layoutId`) or complex unmount choreography that CSS/AntD cannot express cleanly.

## Review affected effects

Inspect:
- Pointer hover/press on fine-pointer vs touch (no sticky hover, no clipped focus ring).
- Keyboard focus order and visibility (`:focus-visible`) on light and `#bd1235` surfaces.
- Loading/refetch transitions (no skeleton flash on refetch, working `Spin`/status text under `prefers-reduced-motion: reduce`).
- Zero horizontal layout jump when opening Modal/Drawer or toggling loading buttons, and no animation replay on query invalidation.

Use the browser verification workflow in [helpdesk-frontend-testing](../../helpdesk-frontend-testing/SKILL.md) after UI edits; never claim a rule file itself updated application behavior.
