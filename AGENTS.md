# Project instructions

This repository is the CellphoneHUST multichannel Helpdesk: a React/Vite frontend and Spring Boot backend. Preserve the existing stack and the requested scope.

For frontend work, read [frontend/AGENTS.md](frontend/AGENTS.md). Read the relevant project-local skills before implementation:

- [frontend-design](.agents/skills/frontend-design/SKILL.md): new UI, responsive layout and visual/interaction changes.
- [ui-ux-pro-max](.agents/skills/ui-ux-pro-max/SKILL.md): design intelligence search CLI and visual polish checklist constrained to Ant Design 6 and the existing stack.
- [vercel-react-best-practices](.agents/skills/vercel-react-best-practices/SKILL.md): React implementation, data fetching and performance.
- [web-design-guidelines](.agents/skills/web-design-guidelines/SKILL.md): review of affected UI and accessibility.
- [helpdesk-frontend-testing](.agents/skills/helpdesk-frontend-testing/SKILL.md): regression testing, browser verification and choosing mocked versus real API tests for changed user flows.
- [vercel-composition-patterns](.agents/skills/vercel-composition-patterns/SKILL.md): component API design and focused refactoring when props, state ownership or repeated structures become difficult to maintain.

Documentation-only work does not require a UI audit. These are project adaptations, not instructions to migrate to Next.js. See [.agents/skills/SOURCES.md](.agents/skills/SOURCES.md) for upstream sources and maintenance.

Use package manifests, lockfiles, source and current API contracts to verify implementation details. Some older README sections describe an earlier implementation; do not remove features based on them alone. Business specifications live in `Thiet_ke/` and `De_tai/`; `DAU_VIEC_GIAO_DIEN.md` maps implemented screens. Surface material differences between specifications and API behavior instead of silently inventing business rules.
