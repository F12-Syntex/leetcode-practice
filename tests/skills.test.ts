import { expect, it } from "vitest";
import { reviewState } from "@/lib/schedule";
import { scoreSkills, type SkillInput } from "@/lib/skills";
import type { Attempt } from "@/lib/types";
import { attempt, NOW } from "./helpers";

const problem = (skill: string, attempts: Attempt[]): SkillInput => ({
  difficulty: "Medium",
  skills: [{ slug: skill, name: skill }],
  review: reviewState(attempts, "Medium", NOW),
});

it("puts the weakest skill with enough data first", () => {
  const scores = scoreSkills([
    ...[1, 2, 3].map((d) => problem("graphs", [attempt(d, { durationS: 600 })])),
    ...[1, 2, 3].map((d) => problem("dp", [attempt(d, { status: "failed" })])),
    problem("tries", [attempt(1, { status: "failed" })]),
    problem("never-tried", []),
  ]);
  expect(scores.map((s) => s.slug)).toEqual(["dp", "graphs", "tries"]);
  expect(scores[0]).toMatchObject({ score: 0, attempted: 3, solved: 0, averageMinutes: null, enoughData: true });
  expect(scores[1]).toMatchObject({ solved: 3, averageMinutes: 10 });
  expect(scores[2].enoughData).toBe(false);
});

it("scores more evidence higher and old solves lower", () => {
  const score = (n: number, daysAgo: number) =>
    scoreSkills(Array.from({ length: n }, () => problem("graphs", [attempt(daysAgo)])))[0].score;
  expect(score(6, 1)).toBeGreaterThan(score(2, 1));
  expect(score(6, 60)).toBeLessThan(score(6, 1));
});
