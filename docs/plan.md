# Build plan

What the app is, how it's put together and why. The design is the prototype agreed on 26 December 2026: a workbook-style sheet and a skill tree. On 27 December the green and the floating dock made way for greys and browser-style tabs: the pages are tabs in the window's own title bar (`page-tabs.tsx`), and each page has a row of tools under it. Every page starts its text at `--spacing-gutter`.

## Screens

| Screen | Address | What it does |
|---|---|---|
| Problems | `/` | A sheet of every problem you've started. Sort, search, filter by topic, hide columns, edit notes, start a new one in the last row |
| Tries | `/tries` | Every try, newest first, and the button that syncs with LeetCode |
| Skills | `/skills` | A sheet with a row for each of the 13 topics in learning order and its problems across. Lines in front of the names show what builds on what |
| Code | `/problems/[slug]` | The problem, note or past tries beside the editor, with the AI's steps next to the lines they're about. The walkthrough takes the problem's place while it's open |

New problem is the only window, and it never changes size. Settings is a page, drawn as a map of what the app talks to: a line is dashed until that place is connected.

The editor is CodeMirror. Its colours are the `--code-*` tokens in `globals.css` and its font is `--font-code`, so a new look only changes those. `editor-theme.ts` says which token goes where.

Suggestions for Python come from `python-suggest.ts`. `python-types.ts` reads the code, without running it, to tell what each variable holds, using the problem's signature for the function's own parameters. `python-names.ts` lists what each type can do. They complete names and syntax, never a solution.

## Where data lives

Everything you make is in the browser's own database (IndexedDB, through Dexie). The Next.js server stores nothing. It does two things a web page can't: pass LeetCode calls to the extension, and hold the OpenRouter key.

- `src/lib/db.ts` is the database, `store.ts` reads and writes it, `practice.ts` is what the screens call.
- `src/lib/library.ts` turns the saved rows into what the screens show. Nothing it works out is stored, so changing the scoring never needs a migration.

### Backups

- The app copies everything into a second browser database, at most every 30 minutes and only after something changed. It keeps the last five, plus one a day for two weeks.
- Restoring makes a copy of the current state first, so a restore can be undone.
- A backup can be saved as a file and restored from one. That file is the only copy that survives clearing the browser's data for this site.

## Desktop app

`desktop/` is an Electron window around the same server, `next start` on a fixed port.

- `updater.mjs` keeps the app's own copy of the repo on the latest `main`. It moves the old build aside, builds the new one in place, and only forgets the old one once the new one answers. A failed or cut-off update is undone. The copy's path never changes, because the keys file and the extension's folder are in it.
- `bootstrap.mjs` is what's installed. It runs the `desktop/` code from that copy, so the desktop app updates itself the same way.

## Trying code

- **Run** checks the examples. Python and JavaScript run in the browser, each in a worker that is stopped after three seconds. Python is Pyodide, which `scripts/python.mjs` puts in `public/python`, so it needs no network. LeetCode's "Python" is Python 2, which is only imitated there, so a failure is checked with LeetCode's own Run when it's connected. Other languages always use LeetCode's Run.
- **Submit** saves the try first, then sends it. If it can't be sent, the try stays with the result of the examples and a button to send it later.
- **The timer** (`src/lib/coding-clock.ts`) counts only while you write code: it stops 30 seconds after your last key, and at once when you leave the editor, run or submit. That time is saved with the try, and the minutes a solve should take in `schedule.ts` are minutes of coding.
- LeetCode's verdict always replaces the one from the examples.

## LeetCode

There is no official API, so the app works through your own open, signed-in LeetCode tab.

1. The page asks the app's server (`/api/leetcode/[action]`), as it would any API.
2. The server hands the job to the extension, which keeps a question open at `/api/link`. `src/lib/server/link.ts` matches jobs and answers.
3. The extension runs `src/lib/leetcode/client.ts` and makes each request from inside the LeetCode tab (`extension/in-tab.ts`), so the site sees its own page asking.

Going through the server, not the page, is what lets the app run in Electron or another browser while LeetCode is open in Chrome. The extension looks for the app on two fixed ports, listed in `src/lib/leetcode/link.ts`.

Safety: the server only takes answers from the extension's own id, which the `key` in `extension/manifest.json` fixes. The extension only does the listed actions, and never reads the session cookie.

### Videos

Every problem links to NeetCode's video about it, next to its LeetCode link. `src/lib/neetcode.json` holds the YouTube ids by problem number, taken from NeetCode's public repo and his two channels (NeetCode and NeetCodeIO) in January 2027, and checked against LeetCode's own numbers and titles. When there is no video, the link searches YouTube for the problem. Opening either before the code passes counts as help, because it shows the solution.

### Sync

- New submissions come first, then all older history, 20 to a page. Each page is saved as it arrives, so a sync that stops carries on from there next time.
- Names, levels and topics come from the list behind leetcode.com/progress, a hundred problems per request. A problem saved this way is an `outline`: its text is fetched when you open it, so a sync never downloads problem texts in bulk.
- If that list stops working, sync looks up to 10 problems at a time instead.

### Limits

Requests go one at a time, and only when you do something: open a problem, search, run, submit or sync. LeetCode's terms forbid automated access and let them close accounts, so nothing here should ever crawl or get around a block.

## AI help

The model picked in Settings is asked through OpenRouter. It answers in JSON, and `src/lib/teach/answers.ts` checks every answer before anything is shown.

- **Closing**: everything that opens has a cross and closes with Esc, the last one opened first (`use-escape.ts`).
- **Colour** has a meaning. Green passed, red failed or broke, amber is a warning or where to look, and the six step colours tie each step to its lines.
- **Words** such as "anagram" have a dotted underline in the problem text, and pressing one says what it means. The common ones are written in `src/lib/glossary.ts`, so they need no key. The AI adds the ones that belong to one problem.
- **Problem in pictures** makes a small puzzle from the problem.
- **Walk me through it** explains the problem in seven phases, always in this order: the words to know, the problem done by hand, the simple way and what it costs, the better idea, that idea running step by step, writing it yourself, and what it costs. They sit in a row along the top and open in any order. A phase with nothing to say is left out. It explains first: the only questions are a quick check after the problem and after the idea, and you can go on without answering. Any phase can be explained again in simpler words. The goal stays on top and opens into the whole problem. You write the code, in pieces that are checked as you type. It never writes into your editor.
- **Steps** are what each stretch of your code does, next to those lines and in the same colour. Pointing at one side lights up the other. The bar above the code always says whether they are up to date. A step disappears when its lines are changed, because it's about code that's gone. A step's picture is only drawn when you open it.
- **What went wrong** opens under the code after every failed run or submit. It has the error, its line, the input and what the error means (`src/lib/explain-error.ts`, no key needed). The AI then asks one question about the first mistake, and explains it if you want. Other mistakes wait until that one is fixed.
- **Review** is a tab next to Problem, Note and Tries. It opens after every accepted solution, and from Review it on any accepted one in Tries. It reads as a report: an honest verdict, the numbers, each improvement with your lines and the better ones, what you did well, and how it compares with your other solution. The lines you're reading about light up in the editor as you scroll.
- **Rewrite it** writes an improvement into your code, one at a time: the old lines are crossed out and the new ones stand under them. Nothing is changed until you press Use it, and Ctrl Z takes it back. It starts from the report, or from a right click on the lines. The app follows your lines while you edit, so a change you made yourself isn't offered again.
- An improvement is a list of edits (`src/lib/teach/review.ts`), and the better code is made from them by the app, not by the AI. For Python and JavaScript each one is run by itself and with the ones before it, and those that break something are left out. Other languages run once on LeetCode with all of them made. If nothing could be run, the review says so. Each review is kept.
- **Redoing** a problem that is due hides your old solutions in Tries until you solve it again. Showing one or opening its review counts as help.
- **How do I** (Ctrl I) answers a question about the language under the line you're on, with a small example. It doesn't give away the solution, and it doesn't count as help.
- **Right-click** on highlighted code, or Ctrl . at the cursor, opens a menu about those lines. Without a highlight it takes the line. The answer opens beside them, in a small card that floats over the space right of the code (`card-spot.ts`), or under the lines in a narrow window. Its tabs switch between:
  - **Explain**: what the lines do, and what each hard piece of them means.
  - **Simplify**: the same lines, easier to read, written into your code to use or not. Both versions run on the examples, and the answers have to be the same, wrong ones too. So before a problem is solved it never fixes or finishes your code. If it sees a mistake it asks a question about it. If the code can't be run, it says that it wasn't tested.
  - **Values**: what those lines held each time round, for Python and JavaScript. It needs no key.
  - **Ask**: your own question about them. Until the problem is solved, the answer doesn't give away the next step.
  Explain, Simplify and Ask count as help until the code passes. Looking at values doesn't. The same lines of the same code aren't asked about twice while the problem is open.
- **How fast it is** counts how often each line runs as the input grows.

Lessons and readings are kept in the `taught` table, so the same thing is never asked twice. They aren't in backups, because they can be made again.

### Keeping up with your code

Steps follow the code by themselves, and most changes cost nothing.

- `meaning.ts` compares code without its comments, blank lines, spacing and prints, and recognises a name that was only changed for another. `follow.ts` moves the steps along with their lines and works out which lines really need reading.
- Only those lines are asked about, 4 seconds after you stop typing and at most every 30 seconds. A failed run is read straight away. Code that was read before, such as after an undo, isn't read again.
- Nothing is asked while a line is unfinished, while the steps are closed, or before you've typed anything.
- Why a run failed is a question of its own, asked once for the same code and input.
- Settings shows what this month's answers cost, as OpenRouter reports it. An answer that was cut off isn't counted.

### Pictures

Nothing is drawn for one problem in particular. The AI picks from 13 kinds of drawing (`src/lib/teach/picture.ts`), from a row of boxes to a tree, a graph or a free sketch, and fills them in. A value that starts with `=` is an expression, such as `=s.slice(left, right + 1)`, worked out from what the code really held at that moment. `expression.ts` reads those itself and never runs them as code.

### Knowing what the code does

`src/lib/run/` watches Python and JavaScript code while it runs in the worker, without network access. That gives what every variable held after each line.

- A lesson is made in three pieces (`src/lib/teach/lesson.ts`), and each phase opens as soon as it's written: `meet` (words and problem), `think` (the simple way, the idea and the costs) and `make` (the run and the writing). Words the app knows are there at once.
- The solution and the pieces of writing are run first, and the solution has to pass the examples. If a piece can't be used, the AI is asked once more with the reason. After that the phase says what was wrong and offers another try, and the answer is kept in the `taught` table as `failed:<piece>` with the reason and the model.
- A piece of writing counts as done when your code holds the same values, in the same order, as the lesson's code for that piece. The names don't matter. Passing every example finishes all of them.
- Other languages can't be watched like this, so the AI reads the code when you press Check it.

Solving a problem writes its note, unless that's turned off. `src/lib/auto-note.ts` decides where the text goes: it replaces only what it wrote itself, and leaves it alone once you've changed it.

`src/lib/ai/openrouter.ts` is the only file that talks to OpenRouter. The choice of model is saved with your data. The key isn't: Settings writes it to `.env.local`. Without a key, the 27 built-in problems still have written hints.

## Skill tree

`src/lib/topics.ts` has the topics and `roadmap.ts` the problems in each. The order loosely follows the NeetCode roadmap. `lane` in `topics.ts` places a topic's dot in the lines. A cell's colour is the problem's state, and amber is only for the one to do now. Nothing is locked, and a topic is done when all its listed problems are finished.

A problem is finished once it's solved, until it's due again. From then it counts as unfinished: its topic isn't done, and Next leads back to it in the order of the tree. A problem more than 30 days late has lapsed. It stays unfinished, but leaves the count on the Problems tab, so coming back after a long break doesn't start with a pile of late work.

### Coming back to an old topic

A topic with at least three old solves, one of them medium or hard, isn't redone problem by problem (`src/lib/refresh.ts`).

1. Next is one medium problem from it, one you've solved before if there is one.
2. Solved without help, the topic is refreshed. Its lapsed problems get new dates, one a week from two weeks on. Any medium or hard problem solved without help does this, and failed tries before the solve don't matter.
3. If the last medium or hard try failed or needed help, the topic's easy problems come first, then a medium again.
4. Problems you never solved in a refreshed topic wait until the other topics are done.

All of it is worked out from the tries, so the tries and their dates never change.
