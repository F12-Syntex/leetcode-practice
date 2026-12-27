import type { Step } from "./answers";
import { pairUp } from "./lines";
import { codeLines, keyOf, renamed, type CodeLine } from "./meaning";

/** Steps written for one version of the code, carried over to the code as it is now. */
export interface Followed {
  /** The steps that still hold, on the lines they have now. */
  steps: Step[];
  /** Lines that are new or different. */
  changed: number[];
  /** Lines that need a step written, which also has the rest of a step that no longer holds. */
  need: number[];
  /** Where each old line is now. */
  at: Map<number, number>;
  /** Names that were only changed for other names. */
  names: Map<string, string>;
}

/** Only brackets, or a word such as `else`, which say nothing without what is round them. */
const isFiller = ({ words }: CodeLine) => words.every((w) => /^([()[\]{};:,]|else|try|do|pass|end|begin)$/.test(w));

const swap = (text: string, names: Map<string, string>) => (names.size ? text.replace(/`[^`]*`/g, (code) => code.replace(/[\p{L}_$][\p{L}\p{N}_$]*/gu, (w) => names.get(w) ?? w)) : text);

export function follow(steps: Step[], before: string, now: string, lang: string, starter: string): Followed {
  const [a, b] = [codeLines(before, lang), codeLines(now, lang)];
  const names = renamed(a, b, lang);
  const pairs = names ? a.map((_, i) => i + 1) : pairUp(a.map(keyOf), b.map(keyOf));
  const at = new Map(pairs.flatMap((from, i) => (from ? [[a[from - 1].n, b[i].n] as const] : [])));

  const code = new Set(a.map((l) => l.n));
  const real = new Set(b.map((l) => l.n));
  const kept = steps.flatMap((s) => {
    const own = s.lines.filter((n) => code.has(n)).map((n) => at.get(n));
    if (!own.length || own.includes(undefined)) return [];
    const mine = own as number[];
    // Blank lines and comments in the middle go along with what is round them.
    const lines = mine.flatMap((n, i) => {
      const next = mine[i + 1] ?? n + 1;
      const between = Array.from({ length: Math.max(0, next - n - 1) }, (_, k) => n + 1 + k);
      return between.some((m) => real.has(m)) ? [n] : [n, ...between];
    });
    return [{ ...s, from: lines[0], to: lines.at(-1)!, lines, name: swap(s.name, names ?? new Map()), does: swap(s.does, names ?? new Map()) }];
  });

  const old = new Set(at.values());
  const given = new Set(codeLines(starter, lang).map(keyOf));
  const changed = b.filter((l) => !old.has(l.n) && !given.has(keyOf(l))).map((l) => l.n);
  const gone = new Set(steps.filter((s) => !kept.some((k) => k.id === s.id)).flatMap((s) => s.lines.map((n) => at.get(n))));
  const need = names ? [] : b.filter((l) => !isFiller(l) && !given.has(keyOf(l)) && (!old.has(l.n) || gone.has(l.n))).map((l) => l.n);
  return { steps: kept, changed, need, at, names: names ?? new Map() };
}

/** Such as "3 to 5, 9". */
export function runsOf(lines: number[]): string {
  const runs = lines.reduce<number[][]>((all, n) => (all.at(-1)?.at(-1) === n - 1 ? [...all.slice(0, -1), [...all.at(-1)!, n]] : [...all, [n]]), []);
  return runs.map((r) => (r.length === 1 ? `${r[0]}` : `${r[0]} to ${r.at(-1)}`)).join(", ");
}

/** What the AI is told when only part of the code needs reading. Empty when all of it does. */
export function onlyThese({ steps, need }: Followed): string {
  if (!steps.length) return "";
  return `Only write steps for these lines: ${runsOf(need)}.\nThese steps are written already. Don't repeat them.\n${steps.map((s, i) => `${i + 1}. ${s.name} (lines ${runsOf(s.lines)})`).join("\n")}\nIf the new lines belong in one of those, write that one again with all its lines, and add "replaces": [its number].`;
}
