# Project skill sources

Installed on 2026-12-15 using the Codex skill-installer from upstream main branches, then adapted locally:

| Skill | Source | Adaptation |
| --- | --- | --- |
| frontend-design | https://github.com/anthropics/skills/tree/main/skills/frontend-design | Existing identity, Ant Design, Vietnamese copy, operational layouts |
| vercel-react-best-practices | https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices | React/Vite SPA, React Router, TanStack Query/Axios, Helpdesk cache/mutations |
| web-design-guidelines | https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines | Ant Design semantics, Vietnamese UX, role/ticket/AI flow review |

The three upstream SKILL.md entrypoints above are locally modified adaptations. Other bundled upstream rules/references remain unchanged reference material; their Next.js/server examples are not requirements for this SPA. Read the local entrypoint before individual rules.

Added on 2026-12-16: vercel-composition-patterns, installed from https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns using the Codex skill-installer, then adapted for Ant Design and the existing feature/state architecture. The local entrypoint limits upstream blanket boolean-prop/context/React-19 migration prescriptions; bundled rules remain upstream references. The upstream skill declares MIT.

Also added project-authored frontend-design/references/layout-blueprints.md, frontend-design/references/interaction-motion.md, and frontend-design/references/ant-design-tokens.md (upgraded on 2026-12-16 for Ant Design 6.7.2 tokens, Storefront vs Operational design zones, responsive screen blueprints, App.useApp(), motion tokens, micro-interaction recipes, and non-freezing reduced-motion spinners; legacy conflicting backend UI skill removed). The timing ranges and layout targets in these references are project defaults, not external standards.

Project-authored additions: helpdesk-frontend-testing/SKILL.md and vercel-react-best-practices/references/data-boundaries.md. They derive from the current Vitest/Playwright configuration, test suites, shared API/session/attachment code and feature flows. They are local instructions, not additional upstream Vercel or Anthropic rules.

The interface snapshot is pinned to upstream commit 434b7f91364665f2f733b310ec54809bf8f37937; SHA-256 d246b026f4f29b5823a9cc857f9edf3d2507002e055e32040cadeaf3b38e0234.

Anthropic's license is retained in frontend-design/LICENSE.txt. The upstream Vercel React skill declares MIT in its frontmatter; the downloaded Vercel skill folders and repository root do not provide a standalone license file. Source links and attribution are retained here and in each adapted entrypoint.

On upstream updates, review changes and reapply project adaptations instead of overwriting entrypoints. Verify assumptions against frontend/package.json, routing/providers and API contracts; validate frontmatter and relative links. Skills are project-local in .agents/skills and do not modify global skills for other projects.
