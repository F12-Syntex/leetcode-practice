# Build plan

What the app is, how it's put together and why. The design is the prototype agreed on 26 December 2026: a workbook-style sheet, a floating dock and a skill tree you can move around in.

## Screens

| Screen | Address | What it does |
|---|---|---|
| Problems | `/` | A sheet of every problem you've started. Sort, search, filter by topic, hide columns, edit notes, start a new one in the last row |
| Tries | `/tries` | Every try, newest first, and the button that syncs with LeetCode |
| Skills | `/skills` | 13 topics in learning order on a map you can drag and zoom. Pressing one opens its problems in place |
| Code | `/problems/[slug]` | The problem, note or past tries beside the editor. Help opens under the line it's about |

New problem and Settings are the only two windows. They share one component and never change size.

## Where data lives

Everything you make is in the browser's own database (IndexedDB, through Dexie). The Next.js server stores nothing. It does two things a web page can't: talk to LeetCode, which doesn't accept calls from other sites, and hold the LeetCode session and the Anthropic key.

- `src/lib/db.ts` is the database, `store.ts` reads and writes it, `practice.ts` is what the screens call.
- `src/lib/library.ts` turns the saved rows into what the screens show. Nothing it works out is stored, so changing the scoring never needs a migration.

### Backups

- The app copies everything into a second browser database, at most every 30 minutes and only after something changed. It keeps the last five, plus one a day for two weeks.
- Restoring makes a copy of the current state first, so a restore can be undone.
- A backup can be saved as a file and restored from one. That file is the only copy that survives clearing the browser's data for this site.

## Trying code

- **Run** checks the examples. JavaScript runs in the browser, in a worker that is stopped after three seconds. Other languages use LeetCode's own Run, which needs your session.
- **Submit** saves the try first, then sends it. If it can't be sent, the try stays with the result of the examples and a button to send it later.
- LeetCode's verdict always replaces the one from the examples.

## LeetCode

There is no official API. The app uses your own session, sends one request at a time, and only when you do something: open a problem, search, run, submit or sync. Nothing runs on a timer. LeetCode's terms forbid scraping and let them close accounts, so nothing here should ever crawl or get around a block.

## AI help

Claude is asked when you press a help button, and after a submission that failed. An answer opens under the line it's about, and a fix is only shown when you ask for it. Without a key, the 27 built-in problems still have written hints.

## Skill tree

`src/lib/topics.ts` has the topics and `roadmap.ts` the problems in each. The order loosely follows the NeetCode roadmap. Nothing is locked, and a topic is done when all its listed problems are solved.
