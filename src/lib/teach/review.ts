import { code, json, list, need, object, text, Unusable } from "./answers";
import { applyEdits, cut, indentLike, movedLines, sameCode, type Edit } from "./lines";

/** One improvement. It can touch several places. */
export interface Change {
  title: string;
  why: string;
  edits: Edit[];
  /** It works without the ones before it. */
  alone: boolean;
}

/** What could be better about a solution that works. */
export interface Review {
  verdict: string;
  /** How long the code takes, such as "O(n)". */
  time: string;
  /** Empty unless a faster way is known. */
  slow: string;
  good: string[];
  changes: Change[];
  /** The whole solution with every change made. Empty when nothing is worth changing. */
  better: string;
  compare: { pick: "this" | "other" | "same"; say: string } | null;
}

const MOST = 5;
const whole = (n: unknown): n is number => Number.isInteger(n);

export function readReview(answer: string, mine: string): Review {
  const raw = json(answer);
  const count = mine.split("\n").length;
  const taken = new Set<number>();
  const changes: Change[] = [];
  for (const c of list(raw.changes)) {
    need(Array.isArray(c.edits), `A change had no "edits".`);
    const edits = list(c.edits).flatMap((e) => (whole(e.from) && whole(e.to) && e.from >= 1 && e.from <= e.to && e.to <= count ? [{ from: e.from, to: e.to, code: indentLike(cut(mine, e.from, e.to), code(e.code).replace(/^\s*\n/, "")) }] : []));
    edits.sort((a, b) => a.from - b.from);
    const lines = edits.flatMap((e) => Array.from({ length: e.to - e.from + 1 }, (_, i) => e.from + i));
    // Two changes can't both have a line, or one of them would undo the other. The first one matters more.
    if (!edits.length || edits.length < list(c.edits).length || new Set(lines).size < lines.length || lines.some((n) => taken.has(n))) continue;
    if (!text(c.title) || !text(c.why) || sameCode(applyEdits(mine, edits), mine)) continue;
    lines.forEach((n) => taken.add(n));
    changes.push({ title: text(c.title), why: text(c.why), edits, alone: c.alone !== false });
    if (changes.length === MOST) break;
  }
  const verdict = text(raw.verdict);
  need(verdict, `"verdict" was missing.`);
  need(changes.length || !list(raw.changes).length, `None of the changes could be made: their lines weren't in the code, or two changes had the same line.`);
  const c = object(raw.compare);
  const pick = c.pick === "this" || c.pick === "other" || c.pick === "same" ? c.pick : null;
  return {
    verdict, time: text(raw.time), slow: text(raw.slow), changes, better: betterOf(mine, changes),
    good: (Array.isArray(raw.good) ? raw.good : []).map(text).filter(Boolean).slice(0, 3),
    compare: pick && text(c.say) ? { pick, say: text(c.say) } : null,
  };
}

const betterOf = (mine: string, changes: Change[]) => (changes.length ? applyEdits(mine, changes.flatMap((c) => c.edits)) : "");

/** Keeps only the changes that really work. `works` runs some code, and throws Unusable with the reason when it's wrong. */
export async function proven(review: Review, mine: string, works: (code: string) => Promise<void>): Promise<Review> {
  if (!review.changes.length) return review;
  const kept: Change[] = [];
  let why = "";
  const passes = async (edits: Edit[]) => {
    try {
      await works(applyEdits(mine, edits));
      return true;
    } catch (error) {
      if (!(error instanceof Unusable)) throw error;
      why = error.message;
      return false;
    }
  };
  for (const c of review.changes) {
    const before = kept.flatMap((k) => k.edits);
    const alone = await passes(c.edits);
    if (before.length ? await passes([...before, ...c.edits]) : alone) kept.push({ ...c, alone });
  }
  need(kept.length, why);
  return { ...review, changes: kept, better: betterOf(mine, kept) };
}

/** Where an edit's lines are in the code as it is now. Null once one of them was changed. */
export function placeOf({ from, to }: { from: number; to: number }, moved: Map<number, number>): { from: number; to: number } | null {
  const start = moved.get(from);
  if (!start) return null;
  for (let n = from; n <= to; n++) if (moved.get(n) !== start + n - from) return null;
  return { from: start, to: start + to - from };
}

const times = (code: string, part: string) => {
  const [a, b] = [code, part].map((c) => c.split("\n").map((l) => l.trim()).filter(Boolean));
  return a.filter((_, i) => b.every((l, k) => a[i + k] === l)).length;
};

export type Standing = { state: "open"; edits: Edit[] } | { state: "done" } | { state: "lost" };

/** Whether each change can still be made in the code as it is now, was made, or has lost its lines. */
export function standings(changes: Change[], mine: string, now: string): Standing[] {
  const moved = movedLines(mine, now);
  return changes.map(({ edits }): Standing => {
    const places = edits.map((e) => placeOf(e, moved));
    const made = edits.every((e, i) => (e.code ? times(now, e.code) > times(mine, e.code) : !places[i]));
    if (made) return { state: "done" };
    return places.every((p) => p !== null) ? { state: "open", edits: edits.map((e, i) => ({ ...places[i]!, code: e.code })) } : { state: "lost" };
  });
}
