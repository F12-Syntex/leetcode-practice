# Redo for LeetCode

A web app for practising LeetCode and algorithms. You pick a problem, solve it in the app, and the attempt goes to your real LeetCode account. The app keeps the history LeetCode doesn't show you: how long each problem took, how long ago you solved it, and which topics you keep getting wrong.

**Status:** the MVP is built. Loading, submitting and syncing are tested against a stand-in for LeetCode. The requests a sync makes were also tried on the real site.

## What it does

- **Problems** is a sheet of everything you've started: tries, time spent coding, when to redo it, and your note. Type in the last row to start a new one.
- **Code** has the problem beside an editor. Run checks the examples, Submit saves the try and sends it to LeetCode. The editor suggests what each variable can do in Python and JavaScript, and has find and replace, folding, several cursors, and marks a mistake once you leave its line. Each problem links to NeetCode's video about it.
- **Tries** lists every attempt, failed ones too, and syncs with LeetCode. The first sync brings in your whole history.
- **Skills** is a road map of 13 topics in order, with how you're doing in each.
- **AI help** teaches with pictures made for each problem. It can walk you through a problem, from what it asks to a solution you wrote yourself, in the steps that problem needs, checking your code as you write it. It shows what each step of your code does next to the lines, asks a question where one goes wrong, and shows how fast your code is. Press Ctrl I to ask how something is done in your language. Once a solution is accepted, or for any old one, it reviews it honestly and shows better code with the reasons. It also writes a note for each problem you solve.

## Run it

You need Node.js 22 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. It works without any keys: 27 problems are built in with written hints, and Python and JavaScript run in your browser.

### Desktop app (Windows)

The same app in its own window. You need Git and Node.js, then run this once:

```bash
cd desktop
npm install
npm run install-app
```

Every time you open it, it gets the latest `main` and builds it, then opens. That takes about two seconds when nothing has changed. If you're offline, or a new version doesn't build, the last working version opens instead.

To put it on the taskbar, right-click its icon while it's open and choose **Pin to taskbar**.

| | |
|---|---|
| Address | Always `http://127.0.0.1:47321`. Your data belongs to that address, so don't change it |
| Your data | `profile` in `.leetcode-practice`, in your user folder |
| Keys | Put `.env.local` in `.leetcode-practice\app` |
| Extension folder | `.leetcode-practice\app\extension\dist` |
| Problems | `.leetcode-practice\logs` |

The desktop app has its own data. To bring over what you made in a browser, use **Save as a file** there and restore it here.

Don't edit anything in `.leetcode-practice\app`: updates overwrite it. After changing `src/app/icon.svg`, run `npm run icon` in `desktop` and commit `icon.ico` and `extension/icon.png`. Changes in `desktop` arrive with updates too, except `bootstrap.mjs` and the Electron version, which need `npm run install-app` again.

### Connect LeetCode

The app works through a browser extension and your own open LeetCode tab. The extension comes with the app, and `npm run dev` or `npm run build` puts it in `extension/dist`. Add it once to Chrome, Edge or Brave:

1. Open `chrome://extensions` and turn on **Developer mode**.
2. Press **Load unpacked** and choose the `extension/dist` folder.
3. Open leetcode.com in the same browser, sign in, and leave the tab open while you practise.

Settings in the app says whether it's connected. The app can run in that browser, another one or the desktop window, as long as it's on the same computer at port 3000 or 47321. After an update the extension reloads itself.

Your sign-in never leaves the browser. The extension can only load, search, run, submit and read your own submissions, and only the app on this computer can ask it to.

LeetCode has no official API, and its terms forbid automated access. The app contacts it only when you do something, but using it is still at your own risk.

### Turn on AI help

Make a key on [openrouter.ai/keys](https://openrouter.ai/keys), paste it in Settings and pick a model. The app saves the key in `.env.local` on your computer and only its own server reads it. You can also put it there yourself, as in `.env.example`, and restart the app.

Then you can ask for hints and explanations, which come one small step at a time. After you solve a problem, its note is written for you, and what you wrote yourself stays. You can turn that off in Settings.

OpenRouter charges your account for each answer, at the price shown next to the model. The problem and your code go to OpenRouter and the company behind the model you picked.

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
