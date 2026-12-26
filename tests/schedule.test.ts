import { describe, expect, it } from "vitest";
import { gradeSolve, reviewState } from "@/lib/schedule";
import { attempt, DAY, NOW } from "./helpers";

const dueIn = (state: ReturnType<typeof reviewState>, from: number) => (state.dueAt! - from) / DAY;

describe("gradeSolve", () => {
  it("grades on tries, pace and help", () => {
    expect(gradeSolve("Medium", 0, 15 * 60, false)).toBe("easy");
    expect(gradeSolve("Medium", 0, 28 * 60, false)).toBe("good");
    expect(gradeSolve("Medium", 1, 15 * 60, false)).toBe("good");
    expect(gradeSolve("Medium", 0, 50 * 60, false)).toBe("hard");
    expect(gradeSolve("Medium", 3, 15 * 60, false)).toBe("hard");
    expect(gradeSolve("Medium", 0, 5 * 60, true)).toBe("hard");
  });
  it("doesn't guess a pace for imported attempts", () => {
    expect(gradeSolve("Easy", 0, null, false)).toBe("good");
  });
});

describe("reviewState", () => {
  it("has nothing to say without judged attempts", () => {
    const s = reviewState([attempt(1, { status: "unchecked" }), attempt(1, { status: "judging" })], "Medium", NOW);
    expect(s).toMatchObject({ dueAt: null, recall: 0, solves: [] });
  });
  it("brings an unsolved problem back the next day", () => {
    const s = reviewState([attempt(0, { status: "failed" })], "Medium", NOW);
    expect(dueIn(s, NOW)).toBe(1);
  });
  it("waits longer after an easier solve", () => {
    const first = (minutes: number) => dueIn(reviewState([attempt(0, { durationS: minutes * 60 })], "Medium", NOW), NOW);
    expect([first(10), first(28), first(60)]).toEqual([14, 7, 3]);
  });
  it("grows the gap after an on-time review", () => {
    const s = reviewState([attempt(7, { durationS: 28 * 60 }), attempt(0, { durationS: 28 * 60 })], "Medium", NOW);
    expect(dueIn(s, NOW)).toBe(15);
  });
  it("ignores order, and repeat submissions in one sitting", () => {
    const a = attempt(2, { durationS: 28 * 60 });
    const again = attempt(1.99, { durationS: 60 });
    expect(reviewState([again, a], "Medium", NOW)).toEqual(reviewState([a], "Medium", NOW) && {
      ...reviewState([a], "Medium", NOW), lastAttemptAt: again.submittedAt,
    });
  });
  it("counts failed tries towards the solve that follows them", () => {
    const fails = [3, 2, 1].map((m) => attempt(m / 1000, { status: "failed" }));
    const s = reviewState([...fails, attempt(0, { durationS: 10 * 60 })], "Medium", NOW);
    expect(s.solves).toMatchObject([{ grade: "hard", failedTries: 3 }]);
  });
  it("recalls fully at first and 90% on the due date", () => {
    const solved = attempt(7, { durationS: 28 * 60 });
    expect(reviewState([solved], "Medium", solved.submittedAt).recall).toBe(1);
    expect(reviewState([solved], "Medium", NOW).recall).toBeCloseTo(0.9);
  });
  it("brings a problem back tomorrow when a later try fails", () => {
    const s = reviewState([attempt(10), attempt(0, { status: "failed" })], "Medium", NOW);
    expect(dueIn(s, NOW)).toBe(1);
    expect(s.recall).toBeLessThan(0.5);
  });
  it("never waits more than 180 days", () => {
    const s = reviewState([900, 800, 600, 300, 0].map((d) => attempt(d, { durationS: 300 })), "Medium", NOW);
    expect(dueIn(s, NOW)).toBe(180);
  });
});
