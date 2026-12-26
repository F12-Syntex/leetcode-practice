import type { Grade, ReviewState } from "./schedule";
import type { Difficulty, Skill } from "./types";

const DIFFICULTY_WEIGHT: Record<Difficulty, number> = { Easy: 1, Medium: 1.5, Hard: 2 };
const GRADE_VALUE: Record<Grade, number> = { easy: 1, good: 0.8, hard: 0.5 };
/** Pulls a score down until there is enough evidence behind it. */
const EVIDENCE = 2;
/** Fewer problems than this is too little to call a skill weak. */
export const MIN_PROBLEMS = 3;

export interface SkillScore extends Skill {
  /** 0 to 100. */
  score: number;
  attempted: number;
  solved: number;
  averageMinutes: number | null;
  enoughData: boolean;
}

export interface SkillInput {
  difficulty: Difficulty;
  skills: Skill[];
  review: ReviewState;
}

/** Scores every skill, weakest first. Skills without enough data come last. */
export function scoreSkills(problems: SkillInput[]): SkillScore[] {
  const bySkill = new Map<string, { skill: Skill; items: SkillInput[] }>();
  for (const p of problems) {
    if (p.review.lastAttemptAt === null) continue;
    for (const skill of p.skills) {
      const entry = bySkill.get(skill.slug) ?? { skill, items: [] };
      entry.items.push(p);
      bySkill.set(skill.slug, entry);
    }
  }

  return [...bySkill.values()]
    .map(({ skill, items }) => {
      let earned = 0;
      let weight = 0;
      const minutes: number[] = [];
      for (const { difficulty, review } of items) {
        const w = DIFFICULTY_WEIGHT[difficulty];
        const last = review.solves.at(-1);
        weight += w;
        if (last) earned += w * GRADE_VALUE[last.grade] * review.recall;
        for (const s of review.solves) if (s.durationS !== null) minutes.push(s.durationS / 60);
      }
      return {
        ...skill,
        score: Math.round((100 * earned) / (weight + EVIDENCE)),
        attempted: items.length,
        solved: items.filter((i) => i.review.solves.length > 0).length,
        averageMinutes: minutes.length
          ? Math.round(minutes.reduce((a, b) => a + b, 0) / minutes.length)
          : null,
        enoughData: items.length >= MIN_PROBLEMS,
      };
    })
    .sort((a, b) => Number(b.enoughData) - Number(a.enoughData) || a.score - b.score);
}
