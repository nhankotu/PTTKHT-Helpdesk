# Ant Design and design tokens

Project-authored guidance for consistent styling without adding another design system. Verified against installed `antd` `6.7.2` typings. Paths are relative to the repository root. Inspect installed component typings/version documentation when an API is uncertain.

## Sources of truth

| Concern | Existing location | Preferred change |
| --- | --- | --- |
| Ant Design palette, surface layers, motion and component defaults | frontend/src/app/providers.tsx | `ConfigProvider` global/component theme tokens for shared behavior |
| Brand typography, CSS variables, Tailwind theme and custom layout CSS | frontend/src/styles/globals.css | Semantic CSS variables/utilities for custom HTML and shared layout |
| Feature-specific visuals | Existing feature/layout CSS and components | Scoped class or supported component `classNames`/`styles`/token API |
| Common layout, navigation and branding | frontend/src/shared/components | Reuse before creating another shell/header/brand wrapper |

Keep token intent aligned across Ant Design and custom CSS. If a shared brand or surface value changes, inspect both `providers.tsx` and `globals.css` and update relevant values together. Do not introduce a token-generation pipeline solely to remove a few repeated values.

## Visual system & token contracts

### 1. Brand red (`#bd1235`) vs semantic danger/SLA disambiguation
- Reserve `#bd1235` (`colorPrimary` / `--brand`) strictly for brand chrome, primary CTAs, active tabs/nav indicators, and deliberate interactive accents.
- **Never** rely on plain brand red alone to signal validation failures, destructive deletion, or SLA breaches. Pair Ant Design semantic tokens (`colorError`, `colorErrorBg`, `colorErrorBorder`) with an explicit icon and clear Vietnamese label (`Quá hạn SLA`, `Lỗi gửi tin`, `Xóa vĩnh viễn`).
- On filled brand-red surfaces (e.g., filled header bars or primary banners), pair `#ffffff` foreground text with translucent hover/active backgrounds (`rgba(255, 255, 255, 0.14–0.22)`) and dual-contrast focus rings (`3px` white outline + dark crimson outer halo) so keyboard focus never blends into `#bd1235`.

### 2. Four-level surface & elevation hierarchy
Map `ConfigProvider` tokens (`theme.token`) and CSS custom properties consistently across layers:

| Level | Role | AntD 6 token | Treatment |
| --- | --- | --- | --- |
| **L0 — Canvas** | Page background | `colorBgLayout` | Neutral operational gray (`#f5f6f8` / `#f8fafc`); storefront `#fafafa` |
| **L1 — Container** | Cards, tables, panels | `colorBgContainer` | `#ffffff` + crisp `1px` `colorBorder`; prefer borders over heavy gray drop shadows in operational screens |
| **L2 — Elevated** | Dropdowns, modals, sticky bars, hoverable storefront cards | `colorBgElevated` | `#ffffff` + `boxShadowSecondary` / `boxShadowTertiary` |
| **L3 — Sunken / Semantic Tint** | Composer well, quote/citation box, `INTERNAL` note | Feature/CSS token | Neutral inset (`#f8fafc`) or semantic tint (amber `#fffbeb` + `#fcd34d` border for `INTERNAL`) |

### 3. Verified Ant Design 6.7.2 token targets (`providers.tsx`)
When upgrading shared theme parity, configure these verified `theme.token` and `theme.components` keys instead of scattering `.ant-*` CSS overrides:
- **Global (`theme.token`):** `colorPrimary`, `colorText`, `colorTextSecondary`, `colorBorder`, `colorBgLayout`, `colorBgContainer`, `colorBgElevated`, `colorSuccess`, `colorWarning`, `colorError`, `colorInfo`, `borderRadius`, `borderRadiusSM`, `borderRadiusLG`, `boxShadowSecondary`, `boxShadowTertiary`, `fontFamily`, `fontSize`, `controlHeight`, `controlHeightLG`, plus motion tokens (`motion`, `motionDurationFast`, `motionDurationMid`, `motionDurationSlow`, `motionEaseOut`, `motionEaseInOut`).
- **Components (`theme.components`):** `Button` (`primaryShadow`, `fontWeight`), `Input`, `Alert`, `Table` (`headerBg`, `headerColor`, `rowHoverBg`, `rowSelectedBg`, `cellPaddingBlockSM`, `cellPaddingInlineSM`), `Card` (`bodyPadding`, `headerPadding`, `headerHeightSM`), `Tabs` (`inkBarColor`, `horizontalItemGutter`, `titleFontSize`), `Segmented` (`trackBg`, `itemSelectedBg`, `itemSelectedColor`), `Modal`, `Drawer`, `Skeleton`.
- **Ripple control:** Use `ConfigProvider` `wave={{ disabled: reducedMotion }}` alongside `theme.token.motion` when wiring global reduced-motion preference.

### 4. Runtime context rule: `App.useApp()` over static Ant Design calls
`frontend/src/app/providers.tsx` already wraps the tree in `<AntApp>`. Inside routed components, use `const { message, notification, modal } = App.useApp()` instead of importing static `message.*`, `notification.*`, or `Modal.confirm`. Static calls ignore `ConfigProvider` theme/locale context and produce React/AntD warnings. Do not introduce new static calls; migrate touched flows when editing legacy pages.

## Styling decisions & domain status grammar

- Reuse `Be Vietnam Pro`, established spacing, and consistent control heights. Avoid treating legacy hex values as immutable when fulfilling an explicit redesign brief.
- Preserve CSS layer order (`theme, base, antd, components, utilities`) and hashed Ant Design styles. Tailwind theme/utilities are imported without Preflight intentionally. Do not enable Preflight, remove hashing, sprinkle `!important`, or escalate selector specificity for isolated fixes.
- Choose one clear owner per visual property. Avoid setting the same padding or color in component tokens, inline `style`, Tailwind utilities, and feature CSS simultaneously.
- Scope feature overrides cleanly and account for portals (`Modal`, `Drawer`, `Select` dropdown, `Tooltip` render outside feature containers).
- Keep status colors semantic and multi-cued (text + icon + surface):
  - **Visibility:** `PUBLIC` (white/slate + public label) vs `INTERNAL` (amber tint + border + lock icon + notice banner).
  - **SLA:** `Đúng hạn` (success green), `Cảnh báo ≥80%` (warning amber), `Quá hạn` (semantic error red + alert cue), `Tạm dừng` (neutral slate).
  - **Provenance:** Keep live Helpdesk API data, AI draft suggestions (`chèn vào nháp`, never auto-sent), and local/demo store content visibly distinct.

## Component reuse and verification

Use existing Ant Design primitives before adding wrappers. Extract a wrapper only for repeated product behavior or a clear contract; use [composition guidance](../../vercel-composition-patterns/SKILL.md) for complex APIs.

For theme/token changes, verify representative controls across default, hover, focus-visible, error, loading, and disabled states, including portals, narrow viewports (`390px`/`768px`), text zoom, and long Vietnamese content (`"Đang chờ phản hồi khẩn cấp…"`).
