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

/** The code with other lines in that place. */
export const swap = (code: string, from: number, to: number, lines: string) => code.split("\n").toSpliced(from - 1, to - from + 1, lines).join("\n");

/** New lines with the indent of the ones they replace, when they came without any. */
export function indentLike(old: string, lines: string): string {
  const at = indentOf(old);
  return at && !indentOf(lines) ? lines.split("\n").map((l) => (l.trim() ? old.split("\n").find((x) => x.trim())!.slice(0, at) + l : l)).join("\n") : lines;
}
