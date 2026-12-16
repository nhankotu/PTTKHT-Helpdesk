---
name: ui-ux-pro-max
description: "Adapted UI/UX design intelligence for CellphoneHUST Helpdesk (React/Vite, Ant Design 6, Tailwind without Preflight). Use when designing, building, polishing, or reviewing interfaces: layout hierarchy, typography, spacing, interaction states, accessibility, responsive behavior, and visual polish via local searchable data."
license: Complete terms in LICENSE.txt
metadata:
  upstream-author: nextlevelbuilder
  adaptation: helpdesk-ant-design
---

# UI/UX Pro Max — CellphoneHUST Design Intelligence

Adapted from [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill). Combines searchable local UX/UI pattern databases (80 styles, 194 product profiles, 141 UX guidelines, typography/color/chart/motion/stack references) with CellphoneHUST's production architecture.

Read [frontend instructions](../../../frontend/AGENTS.md) and sibling [frontend-design](../frontend-design/SKILL.md) before applying recommendations.

## CellphoneHUST Stack Constraints (Read First)

Search results from `scripts/search.py` are **design inspiration and UX/interaction rules**, never authorization to replace the repository stack. When applying any recommendation:

- **Preserve UI framework & icons:** Keep React 19 + Vite SPA, **Ant Design 6** (`ConfigProvider` tokens + `App.useApp()`), `@ant-design/icons` (and custom brand SVGs), and **Tailwind v4 without Preflight**. Never install or migrate to `shadcn/ui`, Radix UI, Lucide, GSAP, Framer Motion, or Next.js unless the user explicitly authorizes a stack migration.
- **Preserve brand identity & typography:** Keep **Brand Red `#bd1235`** (`#7f0c24` deep / `#fff1f3` soft) and **Be Vietnam Pro** (with `tabular-nums` for prices, counts, SLA timers, KPIs). Ignore `--design-system` color palettes or English font pairings when they contradict `#bd1235`, semantic status tokens (`#15803d` / `#d97706` / `#dc2626`), or Vietnamese diacritic legibility (`line-height >= 1.25` headings, `>= 1.45` body).
- **Respect visual zones:** Keep Zone A (Retail Storefront `/`, `/cua-hang`, `/gio-hang`, Customer Auth `/login`, `/register`) warm, commercial, and conversion-focused; keep Zone B (Customer Support `/ho-tro`, Staff Login `/staff/login`, Agent/Supervisor/Admin Consoles) structured, dense, calm, and high-throughput. Never leak internal staff workflows into retail chrome or generic retail cards into operational queues.
- **Preserve business truth:** Never invent stats, reviews, order numbers, SLA rules, or auto-send AI replies just to match a marketing section pattern.

## When to Apply

Use when a task changes how CellphoneHUST **looks, feels, moves, or is interacted with**: designing or polishing `/` storefront, separated Customer vs Staff login portals, Helpdesk consoles, responsive collapse behavior, accessibility/contrast audits, or pre-delivery UI verification.

Skip for pure backend Java/Spring Boot changes, database migrations, non-visual refactors, or documentation-only work.

## Rule Categories by Priority

*Follow priority 1→10 to decide focus order; full rationale for all 141 UX rules lives in [quick-reference](references/quick-reference.md), and tactile polish rules in [pro-rules](references/pro-rules.md) (translate app/native icon or touch rules to React/AntD/Tailwind web equivalents).*

| Priority | Category | Impact | Domain | Key Checks (Must Have) | Anti-Patterns (Avoid) |
|----------|----------|--------|--------|------------------------|------------------------|
| 1 | Accessibility | CRITICAL | `ux` | Contrast ≥ 4.5:1 (≥ 3:1 UI/focus), `:focus-visible`, keyboard nav, semantic labels | Removing focus rings, invisible focus on `#bd1235`, icon buttons without `aria-label` |
| 2 | Touch & Interaction | CRITICAL | `ux` | ≥ 44×44px mobile touch targets, clear 7-state hierarchy, loading feedback | Hover-only critical actions, instant 0ms switches without clarity, jumpy spinners |
| 3 | Performance | HIGH | `ux` | Lazy routes/images, `aspect-ratio` space reservation (`CLS < 0.1`), `tabular-nums` | Layout thrashing, full-screen skeleton flashes on background refetch |
| 4 | Style Selection | HIGH | `style`, `product` | Match Zone A vs Zone B character, `@ant-design/icons` SVG vectors | Emoji (`🔥`, `📦`) as structural icons, mixing marketing gloss into ops tables |
| 5 | Layout & Responsive | HIGH | `ux` | Canonical `390 / 768 / 1024 / 1440px`, `min-w-0`, zero horizontal overflow | Fixed pixel widths overflowing `390px`, trapped inner scrollbars on desktop/mobile |
| 6 | Typography & Color | MEDIUM | `typography`, `color` | `Be Vietnam Pro`, safe Vietnamese line-height, 3-layer tokens (`providers.tsx`/`globals.css`) | Raw hex scatter across JSX, clipped accents (`ệ`, `ẩ`, `ộ`), brand red blurred with errors |
| 7 | Animation | MEDIUM | `ux`, `gsap` | `--dur-micro/ui/panel` tokens + AntD `wave`/motion sync, `prefers-reduced-motion` | Blanket `transition: all`, freezing `.ant-spin-dot` spinners under reduced motion |
| 8 | Forms & Feedback | MEDIUM | `ux` | Visible labels, inline Zod/RHF errors, preserved input on error, `App.useApp()` | Placeholder-only inputs, shaking forms, static AntD `message.*` calls |
| 9 | Navigation Patterns | HIGH | `ux` | Context return links (`ContextLink`, `returnTo`), clear Customer vs Staff boundaries | Dead-end breadcrumbs, cross-linking retail shoppers to `/staff/login` |
| 10 | Charts & Data | LOW | `chart` | Legends, `tabular-nums`, accessible contrast, distinct missing-vs-zero states | Relying on color alone without labels/icons |

## Running the Search Tool

Run from the repository root (`d:\NHANTH\PTTKHT-Helpdesk`) with `-f markdown` (works directly on Windows PowerShell + Python 3.14; prefix `$env:PYTHONIOENCODING = 'utf-8'` if terminal encoding rejects Unicode symbols):

```powershell
python .agents/skills/ui-ux-pro-max/scripts/search.py "<query>" --domain <domain> -n 5
```

### Query Contract

1. **System/page direction** → `--design-system -f markdown` (combine with `--density 8` for operational Admin/Agent consoles or `--variance 7` for Storefront `/` exploration, then override colors/fonts with CellphoneHUST's `#bd1235` + `Be Vietnam Pro`).
2. **Targeted UX/accessibility/layout question** → `--domain ux` (e.g., `"ecommerce product card contrast" --domain ux`, `"enterprise login form validation" --domain ux`, `"sticky header mobile drawer" --domain ux`).
3. **Implementation pattern** → `--stack react` or `--stack html-tailwind` (map utility advice to Ant Design 6 + Tailwind v4 without Preflight).

Keep queries concise (2–5 terms, one intent per query). Verify domain fit before applying.

| Need | Domain | Example Command |
|---|---|---|
| Full page direction | `--design-system` | `python .agents/skills/ui-ux-pro-max/scripts/search.py "electronics ecommerce minimal storefront" --design-system -p "CellphoneHUST" -f markdown` |
| Ops portal / admin | `--design-system` | `python .agents/skills/ui-ux-pro-max/scripts/search.py "enterprise helpdesk operations console" --design-system --density 8 -p "Helpdesk Ops" -f markdown` |
| UX & A11y outcomes | `ux` | `python .agents/skills/ui-ux-pro-max/scripts/search.py "error summary validation focus" --domain ux -n 5` |
| Landing / storefront blocks | `landing` | `python .agents/skills/ui-ux-pro-max/scripts/search.py "ecommerce hero category grid" --domain landing -n 5` |
| React state/perf patterns | `react` | `python .agents/skills/ui-ux-pro-max/scripts/search.py "rerender memo filter list" --stack react -n 5` |

### On Zero Results

Do not fabricate search results. Retry once with narrower terms or an explicit `--domain`; if still empty, fall back cleanly to [ecommerce-visual-craft](../frontend-design/references/ecommerce-visual-craft.md), [layout-blueprints](../frontend-design/references/layout-blueprints.md), and the priority table above, noting explicitly that fallback project rules were used.

## Pre-Delivery Visual Quality Pass

Before finishing any storefront, auth portal, or console UI change:

1. Cross-check [ecommerce-visual-craft](../frontend-design/references/ecommerce-visual-craft.md) (7-state priority, Zone A retail craft, separated Customer vs Staff login craft).
2. Read relevant sections of [quick-reference](references/quick-reference.md) (§1–§3 CRITICAL + HIGH) and SVG/contrast/touch rules in [pro-rules](references/pro-rules.md).
3. Perform browser self-critique at `1440px` and `390px` (plus keyboard tab-through and `prefers-reduced-motion`) per [web-design-guidelines](../web-design-guidelines/SKILL.md).
