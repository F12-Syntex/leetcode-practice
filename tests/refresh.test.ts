import { expect, it } from "vitest";
import { buildLibrary } from "@/lib/library";
import { ROADMAP } from "@/lib/roadmap";
import type { Attempt, Problem } from "@/lib/types";
import { builtIn } from "@/lib/builtin";
import { attempt, DAY, NOW } from "./helpers";

const YEARS = 1200;
const listed = (topic: string) => ROADMAP.filter((p) => p.topic === topic);
const problem = (slug: string): Problem => ({ ...builtIn("two-sum", NOW)!, ...ROADMAP.find((p) => p.slug === slug)! });
const HASHING = listed("Hashing").map((p) => p.slug);
const [EASY, EASY_2, EASY_3, MEDIUM, MEDIUM_2] = HASHING;

/** Everything in these topics was solved years ago, then `since` happened. */
function comeback(topics: string[], since: Attempt[], skip: string[] = [], now = NOW) {
  const slugs = topics.flatMap(listed).map((p) => p.slug).filter((s) => !skip.includes(s));
  const all = [...new Set([...slugs, ...since.map((a) => a.slug)])];
  const old = slugs.map((slug, i) => attempt(YEARS + i, { slug, durationS: null }));
  return buildLibrary(all.map(problem), [...old, ...since], [], now);
}
const state = (lib: ReturnType<typeof comeback>) => [lib.next?.slug, lib.next?.why];

it("starts an old topic with a medium problem you solved before", () => {
  expect(state(comeback(["Hashing"], []))).toEqual([MEDIUM, "check"]);
  // Not the first medium of the tree, if that one was never solved.
  expect(state(comeback(["Hashing"], [], [MEDIUM]))).toEqual([MEDIUM_2, "check"]);
  // Easy ones done since say nothing about the medium.
  expect(state(comeback(["Hashing"], [attempt(0, { slug: EASY })]))).toEqual([MEDIUM, "check"]);
});

it("refreshes the topic once the check is solved without help, and spreads out its other problems", () => {
  const lib = comeback(["Hashing", "Two pointers"], [attempt(0, { slug: MEDIUM })]);
  expect(lib.tree[0]).toMatchObject({ done: true, finished: 6, redo: 0 });
  expect(lib.next?.topic).toBe("Two pointers");
  const dates = HASHING.filter((s) => s !== MEDIUM).map((s) => lib.bySlug.get(s)!.dueIn!);
  expect(new Set(dates).size).toBe(5);
  expect(Math.min(...dates)).toBeGreaterThanOrEqual(14);
  // What happened stays what happened.
  expect(lib.bySlug.get(EASY)).toMatchObject({ attempts: { length: 1 }, review: { lastSolvedAt: NOW - YEARS * DAY } });
  expect(lib.bySlug.get("valid-palindrome")).toMatchObject({ finished: false, lapsed: true });
});

it("doesn't stack topics refreshed on the same day on the same dates", () => {
  const lib = comeback(["Hashing", "Stack"], [attempt(0, { slug: MEDIUM }), attempt(0, { slug: "min-stack" })]);
  const dates = lib.rows.filter((r) => r.dueIn! >= 14).map((r) => r.dueIn);
  expect(new Set(dates).size).toBe(dates.length);
});

it.each<[string, Partial<Attempt>]>([
  ["failed", { status: "failed" }],
  ["solved with help", { usedHelp: true }],
])("goes to the easier problems when the check was %s, then back to a medium", (_name, how) => {
  const stuck = attempt(0.2, { slug: MEDIUM, ...how });
  expect(state(comeback(["Hashing"], [stuck]))).toEqual([EASY, "easier"]);
  expect(state(comeback(["Hashing"], [stuck, attempt(0.1, { slug: EASY })]))).toEqual([EASY_2, "easier"]);
  const easy = [EASY, EASY_2, EASY_3].map((slug) => attempt(0.1, { slug }));
  expect(state(comeback(["Hashing"], [stuck, ...easy]))).toEqual([how.usedHelp ? MEDIUM_2 : MEDIUM, "check"]);
  expect(comeback(["Hashing"], [stuck, ...easy, attempt(0, { slug: MEDIUM_2 })]).bySlug.get(HASHING[5])?.finished).toBe(true);
});

it("counts a check that took a few tries, as long as there was no help", () => {
  const lib = comeback(["Hashing"], [attempt(0.2, { slug: MEDIUM, status: "failed" }), attempt(0.1, { slug: MEDIUM })]);
  expect(lib.tree[0].done).toBe(true);
});

it("starts over with a check when being stuck is long ago", () => {
  expect(state(comeback(["Hashing"], [attempt(60, { slug: MEDIUM, status: "failed" })]))).toEqual([MEDIUM, "check"]);
});

it("goes on to other topics before the problems of a refreshed topic you never solved", () => {
  const solvedMedium = attempt(0, { slug: "3sum" });
  const both = comeback(["Two pointers", "Stack"], [solvedMedium, ...HASHING.map((slug) => attempt(1, { slug }))], ["move-zeroes"]);
  expect(both.tree[1]).toMatchObject({ finished: 5, done: false });
  expect(both.next).toMatchObject({ topic: "Stack", why: "check" });
});

it("keeps the dates of the others when one of them is solved again", () => {
  const check = attempt(20, { slug: MEDIUM });
  const before = comeback(["Hashing"], [check]);
  const after = comeback(["Hashing"], [check, attempt(1, { slug: EASY })]);
  const dates = (lib: typeof before) => [EASY_2, EASY_3, MEDIUM_2].map((s) => lib.bySlug.get(s)!.dueIn);
  expect(dates(after)).toEqual(dates(before));
  expect(after.bySlug.get(EASY)!.dueIn).toBeGreaterThan(0);
});

it("brings a refreshed problem back when its new date comes", () => {
  const lib = comeback(["Hashing"], [attempt(16, { slug: MEDIUM }), attempt(8, { slug: MEDIUM })]);
  expect(lib.next).toMatchObject({ slug: EASY, why: "redo" });
  expect(lib.due.map((r) => r.slug)).toEqual([EASY]);
  expect(lib.tree[0].done).toBe(false);
});

it("keeps the normal order for topics that are new, barely touched or up to date", () => {
  expect(state(comeback([], []))).toEqual([EASY, "new"]);
  expect(state(comeback(["Hashing"], [], HASHING.slice(1)))).toEqual([EASY, "redo"]);
  // One old easy solve isn't a topic to refresh, so a new medium one doesn't skip the rest of it.
  expect(comeback(["Dynamic programming"], [attempt(0, { slug: "house-robber" })], listed("Dynamic programming").slice(1).map((p) => p.slug)).tree[10]).toMatchObject({ refreshed: false, redo: 1 });
  const learning = [EASY, EASY_2, MEDIUM].map((slug) => attempt(1, { slug }));
  expect(state(comeback([], learning))).toEqual([EASY_3, "new"]);
});
