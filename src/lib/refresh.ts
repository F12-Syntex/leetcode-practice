import type { Row } from "./library";
import type { Listed } from "./roadmap";
import { DAY, isLapsed, recallAt, reviewState } from "./schedule";

/**
 * The quick way back into topics you knew years ago. One medium problem, solved without help, shows a
 * topic is still there. Its other old problems then get later dates instead of all being due at once.
 * It is worked out from the tries each time, so nothing about it is stored.
 */

/** Why a problem is next. */
export type Why =
  /** A medium problem that shows whether an old topic is still there. */
  | "check"
  /** The check didn't work out, so an easier one comes first. */
  | "easier"
  /** Solved before, and due again. */
  | "redo"
  | "new";

export interface Next extends Listed {
  why: Why;
}

/** Fewer solves than this and a topic wasn't really learned, so it keeps the normal order. */
const KNOWN_SOLVES = 3;
/** A check that went wrong longer ago than this says nothing about today. */
const STUCK_DAYS = 30;
/** When a refreshed topic's other problems come back, in days after the check. */
const SPREAD = { first: 14, step: 7, last: 180 };

const proves = (r: Row) => r.difficulty !== "Easy";
const isKnown = (solved: Row[]) => solved.length >= KNOWN_SOLVES && solved.some(proves);

/** Says why a problem is next, in one sentence. Empty when it is simply the next new one. */
export function reason({ why, topic }: Next): string {
  if (why === "check") return `Solve it without help and ${topic} is refreshed.`;
  if (why === "easier") return "An easier one first, then back to a medium.";
  return why === "redo" ? "You've solved it before, and it's due again." : "";
}

interface Moved {
  at: number;
  due: number;
}

/** Gives the old problems of every refreshed topic their later dates. Returns the topics it did that for. */
export function moveDates(rows: Row[], order: Listed[], topics: string[], now: number): { rows: Row[]; refreshed: Set<string> } {
  const place = new Map(order.map((p, i) => [p.slug, i]));
  const refreshed = new Set<string>();
  const moved = new Map<string, Moved>();

  for (const [topic, own] of Map.groupBy(rows, (r) => r.topic)) {
    const index = topics.indexOf(topic);
    if (index < 0) continue;
    const sorted = [...own].sort((a, b) => (place.get(a.slug) ?? Infinity) - (place.get(b.slug) ?? Infinity) || a.slug.localeCompare(b.slug));
    const checks = own
      .filter(proves)
      .flatMap((r) => r.review.solves.filter((s) => !s.usedHelp).map((s) => s.at))
      .sort((a, b) => a - b);
    for (const at of checks) {
      if (!isKnown(own.filter((r) => r.review.solves.some((s) => s.at < at)))) continue;
      // Judged by what was known at the time, so solving one of them later doesn't shift the others.
      const old = sorted.filter((r) => lapsedThen(r, at, moved.get(r.slug)));
      const step = Math.min(SPREAD.step, (SPREAD.last - SPREAD.first - 6) / Math.max(1, old.length - 1));
      // Topics start on different days, so a few refreshed together don't fall on the same dates.
      old.forEach((r, i) => moved.set(r.slug, { at, due: at + Math.round(SPREAD.first + (index % 7) + i * step) * DAY }));
      if (old.length) refreshed.add(topic);
    }
  }

  return {
    refreshed,
    rows: rows.map((r) => {
      const m = moved.get(r.slug);
      if (!m || r.review.lastAttemptAt! > m.at) return r;
      const recall = recallAt(now - m.at, m.due - m.at);
      return { ...r, review: { ...r.review, dueAt: m.due, recall } };
    }),
  };
}

function lapsedThen(r: Row, at: number, moved: Moved | undefined): boolean {
  const before = r.attempts.filter((a) => a.submittedAt < at);
  const last = before.at(-1);
  if (!last || !isLapsed(last.submittedAt, at)) return false;
  if (moved && moved.at >= last.submittedAt) return isLapsed(moved.due, at);
  const { dueAt, solves } = reviewState(before, r.difficulty, at);
  return solves.length > 0 && dueAt !== null && isLapsed(dueAt, at);
}

/** The next problem of one topic. Null when all of them are finished. */
export function nextIn(listed: Listed[], own: Row[], now: number): Next | null {
  const rowOf = new Map(own.map((r) => [r.slug, r]));
  const open = listed.filter((p) => !rowOf.get(p.slug)?.finished);
  const why = (p: Listed | undefined, reason: Why) => (p ? { ...p, why: reason } : null);

  const solved = own.filter((r) => r.solved);
  if (isKnown(solved) && solved.some((r) => r.lapsed)) {
    const easy = open.find((p) => p.difficulty === "Easy");
    if (easy && isStuck(own, now)) return why(easy, "easier");
    const mediums = open.filter((p) => p.difficulty === "Medium");
    const check = mediums.find((p) => rowOf.get(p.slug)?.solved) ?? mediums[0];
    if (check) return why(check, "check");
  }
  return why(open[0], open[0] && rowOf.get(open[0].slug)?.solved ? "redo" : "new");
}

/** The last medium or hard problem tried in this topic wasn't solved, or only with help. */
function isStuck(own: Row[], now: number): boolean {
  const last = own
    .filter((r) => proves(r) && r.review.lastAttemptAt !== null)
    .sort((a, b) => b.review.lastAttemptAt! - a.review.lastAttemptAt!)[0];
  if (!last || now - last.review.lastAttemptAt! > STUCK_DAYS * DAY) return false;
  const { solves, slipped } = last.review;
  return !solves.length || slipped || solves.at(-1)!.usedHelp;
}
