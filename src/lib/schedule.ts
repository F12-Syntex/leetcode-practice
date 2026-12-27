import type { Attempt, Difficulty } from "./types";

export const DAY = 86_400_000;

const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** Days between two moments as a calendar counts them, so tomorrow is 1 even late at night. */
export const daysBetween = (from: number, to: number) => Math.round((midnight(to) - midnight(from)) / DAY);

/** After this many days overdue, a problem has lapsed. */
const LAPSED_DAYS = 30;
export const isLapsed = (dueAt: number, now: number) => daysBetween(now, dueAt) < -LAPSED_DAYS;

/** Minutes of writing code in a comfortable solve. Slower than this counts as hard work. */
export const TARGET_MINUTES: Record<Difficulty, number> = { Easy: 8, Medium: 15, Hard: 25 };

export type Grade = "easy" | "good" | "hard";

const FIRST_INTERVAL: Record<Grade, number> = { easy: 14, good: 7, hard: 3 };
const GROWTH: Record<Grade, number> = { easy: 3, good: 2.2, hard: 1.2 };
const MAX_INTERVAL = 180;
/** How likely you are to still know a problem on the day its review falls due. */
const RECALL_WHEN_DUE = 0.9;

/** The chance of still knowing a problem, some time into the wait for its next review. */
export const recallAt = (elapsed: number, wait: number) => RECALL_WHEN_DUE ** (Math.max(0, elapsed) / wait);

export interface Solve {
  at: number;
  grade: Grade;
  /** Failed tries since the solve before this one. */
  failedTries: number;
  durationS: number | null;
  /** Help was used at any point since the solve before this one. */
  usedHelp: boolean;
}

export interface ReviewState {
  solves: Solve[];
  lastSolvedAt: number | null;
  lastAttemptAt: number | null;
  /** Null until something has been judged. */
  dueAt: number | null;
  /** Estimated chance of solving it again now, from 0 to 1. 0 when never solved. */
  recall: number;
  /** Solved once, but the latest try, on a later day, failed. */
  slipped: boolean;
}

export function gradeSolve(
  difficulty: Difficulty,
  failedTries: number,
  durationS: number | null,
  usedHelp: boolean,
): Grade {
  if (usedHelp || failedTries >= 3) return "hard";
  // Imported attempts have no duration, so only the number of tries counts.
  const pace = durationS === null ? null : durationS / 60 / TARGET_MINUTES[difficulty];
  if (pace !== null && pace > 1.5) return "hard";
  if (failedTries === 0 && pace !== null && pace <= 0.6) return "easy";
  return "good";
}

/** Works out the review state of one problem from every attempt at it. */
export function reviewState(attempts: Attempt[], difficulty: Difficulty, now: number): ReviewState {
  const judged = attempts
    .filter((a) => a.status === "accepted" || a.status === "failed")
    .sort((a, b) => a.submittedAt - b.submittedAt || a.id - b.id);

  const solves: Solve[] = [];
  let failedTries = 0;
  let usedHelp = false;
  let interval = 0;

  for (const a of judged) {
    usedHelp ||= a.usedHelp;
    if (a.status === "failed") {
      failedTries++;
      continue;
    }
    const grade = gradeSolve(difficulty, failedTries, a.durationS, usedHelp);
    const previous = solves.at(-1);
    if (!previous) {
      interval = FIRST_INTERVAL[grade];
    } else {
      const waited = (a.submittedAt - previous.at) / DAY;
      // Submitting twice in one sitting says nothing new about memory.
      if (waited < 1) {
        failedTries = 0;
        usedHelp = false;
        continue;
      }
      // Solving it early proves less than solving it on time, so grow from the time waited.
      const grown = Math.min(waited, interval * 2) * GROWTH[grade];
      interval = grade === "hard" ? grown : Math.max(interval, grown);
    }
    interval = Math.min(MAX_INTERVAL, Math.max(FIRST_INTERVAL.hard, interval));
    solves.push({ at: a.submittedAt, grade, failedTries, durationS: a.durationS, usedHelp });
    failedTries = 0;
    usedHelp = false;
  }

  const last = solves.at(-1);
  const lastAttemptAt = judged.at(-1)?.submittedAt ?? null;
  if (!last) {
    return {
      solves,
      lastSolvedAt: null,
      lastAttemptAt,
      dueAt: lastAttemptAt === null ? null : lastAttemptAt + DAY,
      recall: 0,
      slipped: false,
    };
  }

  // Failing again after a solve means it has slipped, so bring it back tomorrow.
  const slipped = failedTries > 0 && lastAttemptAt !== null && lastAttemptAt - last.at >= DAY;
  const recall = recallAt(now - last.at, interval * DAY);
  return {
    solves,
    lastSolvedAt: last.at,
    lastAttemptAt,
    dueAt: slipped ? lastAttemptAt + DAY : last.at + Math.round(interval) * DAY,
    recall: slipped ? recall / 2 : recall,
    slipped,
  };
}
