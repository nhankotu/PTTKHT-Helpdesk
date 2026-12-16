# Layout blueprints and visual hierarchy

Project-authored layout, visual hierarchy, and responsive rules for CellphoneHUST Helpdesk. Paths are relative to the repository root. Apply when creating, redesigning, or polishing UI; do not claim existing screens already implement every blueprint without browser verification.

## Two visual zones

Keep the retail storefront visually engaging without diluting the operational speed and clarity of Helpdesk tools:

| Zone | Routes | Visual character | Primary priorities |
| --- | --- | --- | --- |
| **Zone A — Storefront & Customer Entry** | `/`, `/cua-hang`, `/store`, `/cua-hang/:productId`, `/gio-hang`, `/cart`, `/login`, `/register` | CellphoneHUST retail red-and-white (`#bd1235`), generous editorial breathing room, structured product showcase | Clear product discovery, media/price scannability, clean conversion to `/ho-tro`, zero cross-links to internal `/staff/login`, honest distinction from live commerce/backend orders |
| **Zone B — Operational Helpdesk & Staff Portal** | `/staff/login`, `/ho-tro`, `/yeu-cau-cua-toi/*`, `/agent/*`, `/kb`, `/notifications`, `/admin/*`, `/reports` | Neutral `colorBgLayout` canvas (and calm slate operational entry for `/staff/login`) with crisp `colorBgContainer` cards; restrained `#bd1235` accents for primary CTA and active selection only | Task throughput, strict Customer vs Staff boundary (no Register button on `/staff/login`), queue scannability, unmistakable `PUBLIC`/`INTERNAL` separation, draft safety, zero visual noise |

Never import oversized marketing hero blocks, decorative gradients, or hover-lift animations into Zone B tables, queues, or ticket controls.

## Canonical breakpoints, containers, and spacing

Align newly authored or refactored JSX/CSS to these canonical responsive tiers (existing legacy stylesheets such as `globals.css`, `store.css`, `product-detail.css`, and `member.css` contain historical breakpoints like `1500/1199/960/920/760/700/600/480/380px` — preserve working rules unless touching that flow):

| Tier | Width range | Verification target | Layout expectation |
| --- | --- | --- | --- |
| Mobile | `< 640px` | `390px` (plus `360px` stress check) | Single column, `44px` minimum touch targets, drawer/tabs for secondary ticket panels |
| Tablet / Narrow | `640px–1023px` | `768px` | 2-column grids where appropriate; collapse Agent side rails into drawers/tabs |
| Compact Desktop | `1024px–1279px` | `1024px` | 2-pane split or drawer rail; zero horizontal page overflow |
| Wide Workspace | `>= 1280px` | `1440px` | Full multi-column workspace (`Agent` 3-column, `Storefront` 4-column grid) |

- **Container widths:** Storefront, Customer Portal, and Reports default to `1280px` (`max-w-7xl` / `.page-container`); dense operational screens (`Agent`, `Admin`) use `1440px` via `PageShell`; focused auth or narrow single-column reading stays `420px–720px`.
- **Spacing grid:** Base-4 scale (`4, 8, 12, 16, 20, 24, 32px`). Operational cards target `16px` body padding (`12–16px` dense panels); storefront sections use `24–48px` vertical rhythm.
- **Overflow and scroll stability:** Set `min-w-0` on every flex/grid item that holds text, breadcrumbs, code chips, or Ant Design tables. Use `scrollbar-gutter: stable` on root scroll containers where drawers, modals, or filter changes would otherwise shift page width.

## Typography and numeric craft (`Be Vietnam Pro`)

| Role | Size / Weight | Line-height / Tracking | Notes |
| --- | --- | --- | --- |
| Storefront Hero `h1` | `clamp(28px, 3.6vw, 44px)` / `700–800` | `1.2` / `-0.025em` | Pair with `text-wrap: balance` |
| App Page `h1` | `22–24px` / `700` | `1.3` / `-0.02em` | Paired with optional `14px` muted subtitle |
| Section / Card Heading | `15–16px` / `600` | `1.35` / normal | Avoid wrapping card headers onto >2 lines on desktop |
| Body / Message Copy | `14px` / `400` | `1.55–1.6` / normal | Max readable measure ~`68ch` in KB/article reading views |
| Metadata / Header / Tag | `12px` / `500–600` | `1.4` / normal | Clear contrast (`colorTextSecondary`) |
| Technical Identifiers | `12px` mono (`font-mono text-xs`) | `1.4` | `ticketCode`, `version`, `Idempotency-Key` |

- Always apply `font-variant-numeric: tabular-nums` on VND prices, KPI totals, percentages, SLA countdowns, and numeric table columns.
- **Vietnamese diacritic safety:** Never squeeze line-heights below `1.25` on headings or `1.45` on body copy, and avoid fixed-height `overflow-hidden` single-line containers that clip upper/lower Vietnamese diacritics (`ệ`, `ẩ`, `ộ`, `ử`).

## Screen archetype blueprints

### 1. Storefront & Product Detail (`/`, `/cua-hang`, `/cua-hang/:productId`, `/gio-hang`)
- **Header:** Compact sticky top bar with unmistakable hover, active-route indicator, and high-contrast focus rings across light and red header surfaces. Keep mobile action links concise so brand + actions never collide at `<= 390px`.
- **Product grid:** `1 col` (`<480px`), `2 col` (`480–767px`), `3 col` (`768–1023px`), `4 col` (`>=1024px`) with uniform aspect-ratio media frames, 2-line title clamping (`line-clamp-2`), and bottom-aligned price/CTA footer (`margin-top: auto` / flex-col justify-between).
- **Product Detail:** 2-column desktop split (left media gallery + spec table; right sticky purchase/support summary + AI KB Q&A), collapsing cleanly to 1 column below `960px` without horizontal overflow.

### 2. Customer Support & Ticket Detail (`/ho-tro`, `/yeu-cau-cua-toi/*`)
- **Support Center (`/ho-tro`):** `>= 1024px` 2-column split (`6/6` or `5/7`): instant KB search + readable article citations beside the web intake form. On mobile, keep quick KB lookup accessible before/above long intake fields.
- **Ticket Detail (`/yeu-cau-cua-toi/:ticketId`):** `>= 1024px` `8 / 4` grid (PUBLIC conversation + reply composer primary; status progression, SLA summary, attachments, CSAT rating secondary). Never mount or leak internal notes or restricted KB controls.

### 3. Agent 3-Column Operational Workspace (`/agent/tickets/:ticketId`)
- **Wide desktop (`>= 1280px`):** `2 / 6 / 4` (`xl:grid-cols-12` or `260px minmax(0,1fr) 360px`). Target viewport-bounded ergonomic columns (`calc(100dvh - headerHeight - padding)` on sticky side rails and conversation pane) so the composer stays reachable without double-trapping short `max-h` inner scrollbars.
- **Compact desktop & tablet (`768px–1279px`):** Collapse the Ticket Queue Rail into an accessible toggleable `Drawer` from the conversation header bar; keep Conversation + Right Control/AI tabs usable side-by-side at `1024–1279px` or move Context/AI/SLA to a `Drawer`/top tab switch at `768–1023px` so users do not scroll past full columns to reply.
- **Mobile (`< 768px`):** Conversation + Composer remain primary; expose Ticket Rail and Context/AI/SLA panels via `Drawer` or tabs **without** unmounting the composer (use state/CSS hiding carefully so drafts and pending attachments survive panel switching).

### 4. Admin / Supervisor Consoles & Reports (`/admin/*`, `/reports`, `/kb`)
- **Vertical rhythm:** `PageHeader` (title, concise subtitle, primary CTA right) → compact `Filter/Action Toolbar` (flex-wrap, aligned controls, URL-synced shareable filters) → `KPI Summary Row` (`tabular-nums`, equal heights, distinguish missing/failed data from `0`) → `Data Table` (`scroll={{ x: 'max-content' }}` scoped to the table wrapper).
- **Drawer sizing standard:** Quick inspect `480px`, edit forms / SLA alert details `560–640px`, KB version diff/article preview `720px` (always clamped with `min(<width>, 100vw)` on narrow screens).
- **Navigation continuity:** When `StaffNavigation`, `ContextLink`, `returnTo`, or URL search helpers exist in the codebase, preserve them across Reports, Admin consoles, KB, and Agent detail pages so back navigation restores active filters cleanly.
