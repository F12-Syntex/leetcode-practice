import type { Note } from "./db";
import { ROADMAP, LISTED, type Listed } from "./roadmap";
import { DAY, reviewState, type ReviewState } from "./schedule";
import { scoreSkills } from "./skills";
import { TOPICS, topicFromTags, type Topic } from "./topics";
import type { Attempt, Difficulty, Problem } from "./types";

/** A problem you've started, with everything the screens show about it. */
export interface Row {
  slug: string;
  number: string;
  title: string;
  difficulty: Difficulty;
  topic: string;
  /** Oldest first. */
  attempts: Attempt[];
  review: ReviewState;
  solved: boolean;
  /** Solved and not due yet. A problem that is due counts as unfinished until it's solved again. */
  finished: boolean;
  /** Due for so long that it's a fresh start, not a late one. */
  lapsed: boolean;
  /** Minutes the last solve took. */
  took: number | null;
  /** Whole days until it should be done again, below zero when late. */
  dueIn: number | null;
  note: string;
}

export interface TopicStat {
  name: string;
  problems: number;
  tries: number;
  /** Share of tries that passed, 0 to 100. */
  rate: number;
  averageMinutes: number | null;
}

export type StepState = "solved" | "redo" | "next" | "started" | "new";

export interface Step extends Listed {
  state: StepState;
  row: Row | null;
}

export interface Branch extends Topic {
  index: number;
  steps: Step[];
  finished: number;
  /** Solved before, but due again. */
  redo: number;
  /** Every problem is finished. */
  done: boolean;
  /** The first topic that isn't done. */
  current: boolean;
}

export interface Library {
  now: number;
  /** Everything started, in no particular order. */
  rows: Row[];
  bySlug: Map<string, Row>;
  /** What fell due lately, longest overdue first. Lapsed problems come back through the skill tree instead. */
  due: Row[];
  topics: TopicStat[];
  /** Up to three topics with the lowest scores, once there's enough to judge by. */
  weak: string[];
  tree: Branch[];
  /** The first unfinished problem of the skill tree: one that is new, unsolved or due again. */
  next: Listed | null;
}

/** After this many days overdue, a problem has lapsed. */
const LAPSED_DAYS = 30;

const midnight = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** Days between two moments as a calendar counts them, so tomorrow is 1 even late at night. */
export const daysBetween = (from: number, to: number) => Math.round((midnight(to) - midnight(from)) / DAY);

export const topicOf = (p: Pick<Problem, "slug" | "skills">) => LISTED.get(p.slug)?.topic ?? topicFromTags(p.skills);

export function buildLibrary(problems: Problem[], attempts: Attempt[], notes: Note[], now: number): Library {
  const tries = Map.groupBy(attempts, (a) => a.slug);
  const noteOf = new Map(notes.map((n) => [n.slug, n.body]));

  const rows = problems.map((p): Row => {
    const own = (tries.get(p.slug) ?? []).sort((a, b) => a.submittedAt - b.submittedAt || a.id - b.id);
    const review = reviewState(own, p.difficulty, now);
    const dueIn = review.dueAt === null ? null : daysBetween(now, review.dueAt);
    const solved = review.solves.length > 0;
    const timed = review.solves.findLast((s) => s.durationS !== null);
    return {
      slug: p.slug,
      number: p.number,
      title: p.title,
      difficulty: p.difficulty,
      topic: topicOf(p),
      attempts: own,
      review,
      solved,
      finished: solved && dueIn !== null && dueIn > 0,
      lapsed: dueIn !== null && dueIn < -LAPSED_DAYS,
      took: timed ? Math.max(1, Math.round(timed.durationS! / 60)) : null,
      dueIn,
      note: noteOf.get(p.slug) ?? "",
    };
  });

  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const due = rows.filter((r) => r.dueIn !== null && r.dueIn <= 0 && !r.lapsed).sort((a, b) => a.review.dueAt! - b.review.dueAt!);
  const scores = scoreSkills(
    rows.map((r) => ({ difficulty: r.difficulty, skills: [{ slug: r.topic, name: r.topic }], review: r.review })),
  );
  const topics = [...Map.groupBy(rows, (r) => r.topic)]
    .map(([name, own]): TopicStat => {
      const judged = own.flatMap((r) => r.attempts).filter((a) => a.status === "accepted" || a.status === "failed");
      return {
        name,
        problems: own.length,
        tries: judged.length,
        rate: judged.length ? Math.round((100 * judged.filter((a) => a.status === "accepted").length) / judged.length) : 0,
        averageMinutes: scores.find((s) => s.name === name)?.averageMinutes ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const next = ROADMAP.find((p) => !bySlug.get(p.slug)?.finished) ?? null;
  const tree = TOPICS.map((topic, index): Branch => {
    const steps = ROADMAP.filter((p) => p.topic === topic.name).map((p): Step => {
      const row = bySlug.get(p.slug) ?? null;
      const state = row?.finished ? "solved" : p === next ? "next" : row?.solved ? "redo" : row ? "started" : "new";
      return { ...p, state, row };
    });
    const finished = steps.filter((s) => s.row?.finished).length;
    return {
      ...topic,
      index,
      steps,
      finished,
      redo: steps.filter((s) => s.row?.solved && !s.row.finished).length,
      done: finished === steps.length,
      current: topic.name === next?.topic,
    };
  });

  return {
    now,
    rows,
    bySlug,
    due,
    topics,
    weak: scores.filter((s) => s.enoughData).slice(0, 3).map((s) => s.name),
    tree,
    next,
  };
}
