# Interaction and motion

Project-authored guidance for UI polish in the existing Helpdesk. Apply to changed components; do not add animation to every element or install a motion library for ordinary hover effects.

## Interaction states

| Element | Default direction | Avoid |
| --- | --- | --- |
| Button | Use Ant Design hover/active/focus/loading/disabled states; keep label and dimensions stable | A second CSS animation fighting built-in behavior, disabled controls that appear clickable |
| Link/navigation | Clear color, underline or background feedback; persistent current-page indication | Hover-only navigation, removing focus outlines |
| Clickable card | Subtle border/background/shadow change; optional small transform on spacious customer pages | Moving dense table rows, lifting static informational cards as if clickable |
| Input/select | Clear focus and error border, associated error text; preserve control size | Conveying errors only through motion/color or shaking forms |
| Modal/drawer/menu | Prefer Ant Design's existing enter/exit behavior and focus management | Duplicate CSS/keyframe animations or delaying focus until a decorative sequence finishes |
| Loading content | Skeleton for unknown layout content or a local spinner for an action; preserve usable content during refresh | Flashing whole-page skeletons on every refetch, fake progress or blocking unrelated actions |
| Status/feedback | Brief relevant feedback for the actual result; persistent text for important failures | Perpetual pulsing SLA badges, animation as the only success/error signal |

Hover must have a usable keyboard/touch equivalent. No essential action, tooltip content or ticket information may require hover alone. Do not add click handlers to a whole card with nested buttons/links that create ambiguous interactions.

## Motion choices

- Start from existing component/theme behavior. For new custom effects, use short consistent transitions: roughly 120–180ms for hover/press and 180–240ms for small panel reveals are project defaults, not mandatory timing for library components. Adjust to the interaction rather than forcing all effects to one duration.
- Name transitioned properties; avoid transition: all. Prefer transform/opacity for moving/fading surfaces. Color/border/background changes are appropriate for small controls; avoid expensive large-area animated shadows/filters and layout-driven width/height animation in dense workspaces.
- Use easing that settles quickly and allows interruption. No bounce, parallax, cursor trails or decorative auto-playing loops in Agent/Admin screens. Customer landing/store pages may have a restrained focal effect when requested and when it serves the page.
- Keep motion separate from business completion: an animation finishing does not mean an API write succeeded. Pending state and duplicate-submit prevention must last as long as the request needs.
- Preserve reading/scroll position, focus and drafts during refresh or transitions. Never animate hidden content into a state where it remains focusable or exposed incorrectly to assistive technology.
- Honor prefers-reduced-motion: remove nonessential translation/scale, looping shimmer and smooth scrolling for affected flows, while retaining understandable loading/status feedback. Coordinate the current Ant Design motion configuration using installed-version APIs when needed; a CSS media query alone may not change library JS behavior.
- Gate optional hover movement with hover-capable/fine-pointer media queries when appropriate. Touch must work without sticky hover, and pressed feedback must not require hover detection.

## Review affected effects

Check pointer hover/press, keyboard focus/activation, disabled and pending states, rapid repeated interaction, touch/narrow layout and reduced motion. Confirm no layout shift, clipped focus ring, changed hit area or motion-dependent delay in essential actions. Use the existing browser testing workflow if code changes; do not claim a rule update has added effects to the application.
