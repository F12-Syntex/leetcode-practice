@AGENTS.md

# Redo for LeetCode

A Next.js web app for practising LeetCode: solve problems in the app, sync attempts both ways with the real LeetCode, and learn which topics need work from the attempt history. `README.md` lists the planned features.

## Commands

- `npm run dev`, `npm run build`, `npm run lint`
- `npx tsc --noEmit` for types. On a fresh clone run `npx next typegen` first, because `LayoutProps` and `PageProps` are generated.
- Lint, types and build must pass before a commit.

## Rules

- Design first, then build. Don't build a screen before its design has been agreed.
- Keep the MVP simple. Leave out anything that isn't in the README's feature list unless asked.
- Save every attempt, failed ones too. Skill levels and revisit dates are worked out from attempts, so losing one makes both wrong.
- LeetCode is only reached through the extension and the user's open tab, never from the server.
- This repo is public. LeetCode session cookies, API keys and personal practice data never go in it. Secrets live in `.env.local` and are read only on the server.
- Use npm, and commit `package-lock.json`.

## Git

- Commit format: `<type>(<scope>): <description> [vX.Y.Z]`, for example `feat(editor): add run button [v0.2.0]`.
- The version comes from `package.json`. Bump it in the same commit (`npm version <x.y.z> --no-git-tag-version`): `feat` bumps minor, everything else bumps patch, and before 1.0 a breaking change bumps minor.

## Tools and skills

Some of these are personal skills or connectors, so skip any that isn't available.

| When | Use |
|---|---|
| Planning a feature | `superpowers:brainstorming`, then `superpowers:writing-plans` |
| Finding how real apps solve a screen | Mobbin MCP |
| Finding a component | 21st.dev MCP, `21st:21st-ui` |
| Designing or building UI | `frontend-design`, `design:design-system` |
| Reviewing UI | `design:design-critique`, `design:accessibility-review`, 21st.dev `check` |
| Writing text in the app | `human-text`, `design:ux-copy` |
| Logic such as scheduling, scoring and sync | `superpowers:test-driven-development` |
| Fixing a bug | `superpowers:systematic-debugging` |
| Committing | `github` |
| A large build with parallel parts, only when asked | `tiered-swarm` |
