const key = (l: string) => l.trim();

/** For each of `b`, which one of `a` it is, counting from 1. Zero for a new one. */
export function pairUp(a: string[], b: string[]): number[] {
  // The longest run both have, in order.
  const best = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const out: number[] = [];
  for (let i = 0; out.length < b.length; ) {
    const j = out.length;
    if (i < a.length && a[i] === b[j]) out.push(++i);
    else if (i < a.length && best[i + 1][j] > best[i][j + 1]) i++;
    else out.push(0);
  }
  return out;
}

/** For each line of `now`, which line of `before` it is, both by number. Indents don't count. */
const cameFrom = (before: string, now: string) => pairUp(before.split("\n").map(key), now.split("\n").map(key));

/** Which lines of `now` aren't in `before`, by line number. */
export function changedLines(before: string, now: string): number[] {
  const lines = now.split("\n");
  return cameFrom(before, now).flatMap((from, i) => (from || !lines[i].trim() ? [] : [i + 1]));
}

/** Where the lines of `before` are in `now`. Ones that changed are left out. */
export const movedLines = (before: string, now: string) => new Map(cameFrom(before, now).flatMap((from, i) => (from ? [[from, i + 1] as const] : [])));

/** The same code, whatever its spacing. */
export const sameCode = (a: string, b: string) => a.replace(/\s+/g, "") === b.replace(/\s+/g, "");

const indentOf = (code: string) => {
  const all = code.split("\n").filter((l) => l.trim()).map((l) => l.length - l.trimStart().length);
  return all.length ? Math.min(...all) : 0;
};

/** Takes away the indent that every line has. */
export const level = (code: string) => code.split("\n").map((l) => l.slice(indentOf(code))).join("\n");

/** Lines `from` to `to` of some code. */
export const cut = (code: string, from: number, to: number) => code.split("\n").slice(from - 1, to).join("\n");

/** Lines `from` to `to`, and what takes their place. Empty when they just go. */
export interface Edit {
  from: number;
  to: number;
  code: string;
}

/** The code with every edit made. They can't share a line. */
export function applyEdits(code: string, edits: Edit[]): string {
  const lines = code.split("\n");
  for (const e of edits.toSorted((a, b) => b.from - a.from)) lines.splice(e.from - 1, e.to - e.from + 1, ...(e.code ? e.code.split("\n") : []));
  return lines.join("\n");
}

/** What an edit looks like on the code: the lines that go, and the new ones under the line they come after. Zero is above the first. */
export function editView(code: string, { from, to, code: next }: Edit): { gone: number[]; added: { after: number; code: string }[] } {
  const old = code.split("\n").slice(from - 1, to);
  const now = next ? next.split("\n") : [];
  const pairs = pairUp(old, now);
  const kept = new Set(pairs);
  const added: { after: number; code: string }[] = [];
  let run: string[] = [];
  const put = (before: number) => {
    if (run.length) added.push({ after: from + before - 2, code: run.join("\n") });
    run = [];
  };
  pairs.forEach((n, i) => {
    if (n) put(n);
    else run.push(now[i]);
  });
  put(old.length + 1);
  return { gone: old.flatMap((_, i) => (kept.has(i + 1) ? [] : [from + i])), added };
}

/** New lines with the indent of the ones they replace, when they came without any. */
export function indentLike(old: string, lines: string): string {
  const at = indentOf(old);
  return at && !indentOf(lines) ? lines.split("\n").map((l) => (l.trim() ? old.split("\n").find((x) => x.trim())!.slice(0, at) + l : l)).join("\n") : lines;
}
