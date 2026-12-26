# LeetCode Practice

A web app for practising LeetCode and algorithms. You pick a problem, solve it in the app, and the attempt goes to your real LeetCode account. The app keeps the history LeetCode doesn't show you: how long each problem took, how long ago you solved it, and which topics you keep getting wrong.

**Status:** just set up. The repo has a bare Next.js project and no features yet.

## Planned for the MVP

- Fetch LeetCode problems and solve them in a built-in code editor
- Two-way sync: attempts submit to LeetCode, and your LeetCode history comes back
- A record of every attempt, with when you solved it and about how long it took
- Personal notes on each problem
- AI help that explains the problem, breaks it down, reviews your solution and covers its time complexity
- Reminders to revisit a problem, based on how long it's been
- A skill picture per topic, built from your attempts, showing what needs more work

## Run it

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the dev server |
| `npm run build` | Builds for production |
| `npm start` | Runs the production build |
| `npm run lint` | Runs ESLint |
| `npx tsc --noEmit` | Checks types (run a build or `npx next typegen` first on a fresh clone) |

## Stack

Next.js (App Router), React, TypeScript and Tailwind CSS. Exact versions are in `package.json`.

## Working with Claude Code

`CLAUDE.md` has the project rules and `src/CLAUDE.md` has the interface rules.

### MCP servers

`.mcp.json` sets up two design servers. Neither needs a key in the repo: run `/mcp` in Claude Code, pick the server and sign in through the browser.

- **21st.dev** for React and shadcn components
- **Mobbin** for screens and flows from real apps (needs a paid Mobbin plan)

If you already have either one as a claude.ai connector, Claude Code uses the `.mcp.json` entry in this repo and hides the connector, so you may have to sign in once more.

### Skills

`.claude/settings.json` turns on three plugins for this repo. Install them once per machine:

```bash
claude plugin marketplace add anthropics/claude-plugins-official
claude plugin marketplace add anthropics/knowledge-work-plugins
claude plugin install superpowers@claude-plugins-official --scope project
claude plugin install frontend-design@claude-plugins-official --scope project
claude plugin install design@knowledge-work-plugins --scope project
```

`CLAUDE.md` says which skill to use for what.
