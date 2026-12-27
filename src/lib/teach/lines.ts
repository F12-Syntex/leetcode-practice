const key = (l: string) => l.trim();

/** Which lines of `now` aren't in `before`, by line number. Indents don't count. */
export function changedLines(before: string, now: string): number[] {
  const a = before.split("\n").map(key);
  const b = now.split("\n").map(key);
  // The longest run of lines both have, in order.
  const best = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) best[i][j] = a[i] === b[j] ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const out: number[] = [];
  for (let i = 0, j = 0; j < b.length; ) {
    if (i < a.length && a[i] === b[j]) {
      i++;
      j++;
    } else if (i < a.length && best[i + 1][j] > best[i][j + 1]) i++;
    else out.push(++j);
  }
  return out.filter((n) => b[n - 1] !== "");
}

/** The same code, whatever its spacing. */
export const sameCode = (a: string, b: string) => a.replace(/\s+/g, "") === b.replace(/\s+/g, "");
