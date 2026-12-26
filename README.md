# LeetCode Practice

A web app for practising LeetCode and algorithms. You pick a problem, solve it in the app, and the attempt goes to your real LeetCode account. The app keeps the history LeetCode doesn't show you: how long each problem took, how long ago you solved it, and which topics you keep getting wrong.

**Status:** the MVP is built. Loading, submitting and syncing are tested against a stand-in for LeetCode, not yet against the real site.

## What it does

- **Problems** is a sheet of everything you've started: tries, time taken, when to redo it, and your note. Type in the last row to start a new one.
- **Code** has the problem beside an editor. Run checks the examples, Submit saves the try and sends it to LeetCode.
- **Tries** lists every attempt, failed ones too, and syncs with your LeetCode history.
- **Skills** is a road map of 13 topics in order, with how you're doing in each.
- **AI help** opens under the line it's about: hints, a line explained, how fast your code is, a review, and the line that made a submission fail.

## Run it

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. It works without any keys: 27 problems are built in with written hints, and JavaScript runs in your browser.

### Connect LeetCode and Claude

Copy `.env.example` to `.env.local`, fill in what you want to use, and restart the app.

| Key | What it's for |
|---|---|
| `LEETCODE_SESSION`, `LEETCODE_CSRF` | Submitting, syncing and running languages other than JavaScript. They're the `LEETCODE_SESSION` and `csrftoken` cookies from your browser |
| `ANTHROPIC_API_KEY` | AI help. The model it uses needs an Anthropic account with 30-day data retention |

The keys stay on your computer and are only read by the app's own server. Treat the cookies like a password, and only run the app on your own machine.

LeetCode has no official API, and its terms forbid scraping. The app sends a request only when you do something, but using it is still at your own risk.

### Your data and backups

Everything you make is stored in your browser, on that one device. The app copies it into a second browser database at most every 30 minutes, and you can restore from Settings.

Clearing the browser's data for this site removes the backups too. **Save as a file** in Settings gives you a copy that survives that, and moves your data to another browser. The address counts as well: data saved at `localhost:3000` isn't visible at another port.

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the dev server |
| `npm run build` | Builds for production |
| `npm start` | Runs the production build |
| `npm test` | Runs the tests |
| `npm run lint` | Runs ESLint |
| `npx tsc --noEmit` | Checks types (run a build or `npx next typegen` first on a fresh clone) |

`docs/plan.md` explains how it's put together.

## Stack

Next.js (App Router), React, TypeScript and Tailwind CSS, with Base UI, Motion, CodeMirror, Dexie and Phosphor icons. Exact versions are in `package.json`.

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
