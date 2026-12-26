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
  solved: number;
  redo: number;
  done: boolean;
  /** The first topic that isn't done. */
  current: boolean;
}

export interface Library {
  now: number;
  /** Everything started, in no particular order. */
  rows: Row[];
  bySlug: Map<string, Row>;
  /** Longest overdue first. */
  due: Row[];
  topics: TopicStat[];
  /** Up to three topics with the lowest scores, once there's enough to judge by. */
  weak: string[];
  tree: Branch[];
  /** The next unsolved problem of the skill tree. */
  next: Listed | null;
}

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
    const timed = review.solves.findLast((s) => s.durationS !== null);
    return {
      slug: p.slug,
      number: p.number,
      title: p.title,
      difficulty: p.difficulty,
      topic: topicOf(p),
      attempts: own,
      review,
      solved: review.solves.length > 0,
      took: timed ? Math.max(1, Math.round(timed.durationS! / 60)) : null,
      dueIn: review.dueAt === null ? null : daysBetween(now, review.dueAt),
      note: noteOf.get(p.slug) ?? "",
    };
  });

  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const due = rows.filter((r) => r.dueIn !== null && r.dueIn <= 0).sort((a, b) => a.review.dueAt! - b.review.dueAt!);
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

  const next = ROADMAP.find((p) => !bySlug.get(p.slug)?.solved) ?? null;
  const tree = TOPICS.map((topic, index): Branch => {
    const steps = ROADMAP.filter((p) => p.topic === topic.name).map((p): Step => {
      const row = bySlug.get(p.slug) ?? null;
      const late = row?.solved && row.dueIn !== null && row.dueIn <= 0;
      const state = late ? "redo" : row?.solved ? "solved" : p === next ? "next" : row ? "started" : "new";
      return { ...p, state, row };
    });
    const solved = steps.filter((s) => s.row?.solved).length;
    return {
      ...topic,
      index,
      steps,
      solved,
      redo: steps.filter((s) => s.state === "redo").length,
      done: solved === steps.length,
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
