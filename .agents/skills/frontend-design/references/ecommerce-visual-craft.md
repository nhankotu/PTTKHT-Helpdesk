# E-Commerce Visual Craft, Dual Auth Portals & State Discipline

Project-authored commercial craft guide synthesizing `design-system` token/state discipline and `ui-ux-pro-max` retail & enterprise patterns for CellphoneHUST Helpdesk. Preserve React/Vite, Ant Design 6, `Be Vietnam Pro`, and `#bd1235` brand architecture (`../../../../frontend/AGENTS.md` is authoritative).

## 1. Three-layer token discipline

Map styling decisions through three strict layers in [providers.tsx](../../../../frontend/src/app/providers.tsx) and [globals.css](../../../../frontend/src/styles/globals.css) instead of scattering raw hex codes across JSX:

1. **Primitive tokens** (rarely changed raw values): Brand Red scale (`#bd1235`, `#9f0e2c`, `#7f0c24`, `#fff1f3`, `#f3ccd4`), neutral slate grays, spacing multiples of `4px`, radii (`8 / 12 / 16px`), duration tokens (`--dur-micro`, `--dur-ui`, `--dur-panel`).
2. **Semantic tokens** (role aliases): `--brand`, `--brand-hover`, `--brand-soft`, `--brand-border`, `--surface`, `--surface-card`, `--ink`, `--muted`, plus Ant Design `colorPrimary`, `colorBgLayout`, `colorBgContainer`, `colorBgElevated`, `colorError`, `colorWarning`, `colorSuccess`.
3. **Component tokens** (scoped component surface rules): AntD `theme.components` (`Button`, `Input`, `Card`, `Select`, `Table`, `Drawer`) and feature CSS variables (`--card-hover-shadow`, store/staff shell variables) pointing back to semantic tokens.

## 2. Seven-state interactive priority & contrast parity

Every interactive control (storefront buttons, product cards, category pills, auth inputs, modal actions) must explicitly define states in highest-to-lowest priority:

```text
disabled > loading > active > focus-visible > selected > hover > default
```

- **Contrast floor:** ≥ `4.5:1` for body copy and form labels/hints on both white retail cards (`#ffffff`) and internal slate/dark panels (`#0f172a` / `#1e293b`); ≥ `3:1` for icons, focus rings, input borders, and non-text UI indicators.
- **Touch targets:** ≥ `44×44px` effective tap target on mobile (`< 640px`) for quantity steppers, quick-add buttons, category pills, clear-search triggers, and header icons, with ≥ `8px` spacing between adjacent controls.
- **Icons over emoji:** Use `@ant-design/icons` or explicit brand SVG vector paths everywhere; never use emojis (`🔥`, `📦`, `🛒`) as UI chrome, badges, or nav icons. Mark decorative icons `aria-hidden="true"` and give icon-only controls clear Vietnamese `aria-label`s.

## 3. Zone A — Flagship Storefront (`/`, `/cua-hang/:productId`, `/gio-hang`)

Design `/` to feel immediately like a trustworthy, high-craft Vietnamese electronics storefront — never an internal SaaS landing template:

- **Sticky retail header:** Compact top bar anchored on `#bd1235` (or elevated crisp surface with bottom border), housing Brand link to `/`, clearable search input with high-contrast `:focus-visible`, retail nav links (`/`, `/ho-tro`, quick guide), and **Auth + Cart cluster**:
  - Guest: clear `"Đăng nhập"` link to `/login` + Cart trigger with `tabular-nums` badge.
  - Signed-in Customer: User account pill/dropdown showing display name, `"Yêu cầu hỗ trợ của tôi"` (`/yeu-cau-cua-toi`), and `"Đăng xuất"` without leaving `/`; Staff/Admin users see a clean shortcut to their Helpdesk queue.
  - Surface session-restore failure cleanly (`restoreError` alert with retry/clear session) without hiding shopping controls.
- **Flagship storefront hero + category strip:** Tight editorial split pairing sharp tech value proposition (`Be Vietnam Pro`, balanced line length, `text-wrap: balance`) + primary CTA + secondary browse trigger with studio product visual, grounded by an **honest retail assurance strip** (chính hãng · bảo hành minh bạch · hỗ trợ kỹ thuật trực tuyến — never fake buyer counters or star averages) and an immediately actionable **quick category strip**.
- **Commercial product grid & card blueprint (`1 / 2 / 3 / 4` cols responsive):**
  - Uniform `4:3` inset media frame (`background: #fafafa`, `object-fit: contain`), `#bd1235`-aligned discount badge, concise `category · brand` micro-label, clamped 2-line product title (`line-clamp-2`, Vietnamese diacritic-safe height), clamped summary, `tabular-nums` price (`#bd1235`) + struck-through `originalPrice` (`#64748b`/`#8c969b`), and a **dedicated non-nested `"Thêm vào giỏ"` quick CTA** (never wrap a clickable `<Link>` around another interactive `<button>`; pair `ContextLink` for media/title navigation with a sibling quick-add button inside an `<article>` card container).
  - Horizontal swipeable pill filter strip on mobile (`< 768px`), clearable active filter chips (`danh mục`, `từ khóa`, `sắp xếp`), and Ant Design `Pagination` returning smoothly to catalog head on page turn.
- **Multi-column retail footer:** 3–4 balanced columns (`CellphoneHUST` identity, Danh mục nổi bật, Hỗ trợ mua sắm linking `/ho-tro` · `/yeu-cau-cua-toi` · `/gio-hang`, Giờ & Kênh hỗ trợ) — **zero links to `/staff/login` or internal admin tools**.

## 4. Separated Dual Auth Portals (Zero Cross-Linking)

Customer retail entry and Staff/Admin internal operations represent distinct actors, security boundaries, and visual personalities:

| Aspect | Customer Retail Auth (`/login`, `/register`) | Internal Operations Portal (`/staff/login`) |
|---|---|---|
| **Visual mood** | Bright editorial retail studio (`#fff6f7` / `#ffffff`), warm clean typography, value props tailored to shoppers & warranty tracking | Calm enterprise ops console (high-contrast slate canvas `#0f172a`–`#1e293b` panel paired with crisp white `#ffffff` form card, restrained `#bd1235` focus/CTA) |
| **Component ownership** | Dedicated Customer auth layout + `LoginPage` / `RegisterPage` | Dedicated standalone `StaffLoginPage` (never shares `AuthLayout` or tilted retail member card) |
| **Registration UI** | `"Đăng nhập"` ↔ `"Tạo tài khoản"` (`/register`) visible and balanced | **Strictly no Register button, tab, or link**; concise operational note (*"Tài khoản nội bộ do Quản trị viên cấp"*) |
| **Cross-portal links** | **Zero links** to `/staff/login` (clean return link `"Về cửa hàng"` → `/`) | **Zero links** to `/login` or `/register` (subtle neutral back link to storefront `/` if needed, never member login) |
| **Role enforcement** | Reject or guard cleanly per customer portal contract; redirect `CUSTOMER` to `/` | Validate staff role (`AGENT` / `SUPERVISOR` / `ADMIN`) **before** persisting session; immediately revoke & reject `CUSTOMER` accounts with a crisp inline `Alert` |

For pre-delivery QA, audit both `1440px` and `390px` viewports against [ui-ux-pro-max SKILL.md](../../ui-ux-pro-max/SKILL.md) and [web-design-guidelines SKILL.md](../../web-design-guidelines/SKILL.md).
