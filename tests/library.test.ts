import { expect, it } from "vitest";
import { builtIn } from "@/lib/builtin";
import { ago, clock, minutes, redo, slugFromLink } from "@/lib/format";
import { buildLibrary } from "@/lib/library";
import { suggest } from "@/lib/pick";
import { ROADMAP } from "@/lib/roadmap";
import { TOPICS, topicFromTags } from "@/lib/topics";
import { attempt, DAY, NOW } from "./helpers";

const p = (slug: string) => builtIn(slug, NOW)!;

it("starts empty, with the first problem of the tree next", () => {
  const lib = buildLibrary([], [], [], NOW);
  expect(lib).toMatchObject({ rows: [], due: [], weak: [], next: { slug: "contains-duplicate" } });
  expect(lib.tree).toHaveLength(13);
  expect(lib.tree[0]).toMatchObject({ current: true, done: false });
});

it("works out what's due, what's weak and where you are in the tree", () => {
  const solved = (slug: string, days: number) => attempt(days, { slug });
  const failed = (slug: string, days: number) => attempt(days, { slug, status: "failed" });
  const lib = buildLibrary(
    [p("two-sum"), p("koko-eating-bananas"), p("3sum")],
    [solved("two-sum", 2), failed("koko-eating-bananas", 21), solved("koko-eating-bananas", 20.9)],
    [{ slug: "two-sum", body: "n", updatedAt: 0 }],
    NOW,
  );
  expect(lib.due.map((r) => r.slug)).toEqual(["koko-eating-bananas"]);
  expect(lib.bySlug.get("two-sum")).toMatchObject({ solved: true, took: 20, note: "n", topic: "Hashing" });
  expect(lib.bySlug.get("3sum")).toMatchObject({ solved: false, dueIn: null });
  expect(lib.topics.find((t) => t.name === "Binary search")).toMatchObject({ tries: 2, rate: 50, averageMinutes: 20 });
  expect(lib.tree[4]).toMatchObject({ finished: 0, redo: 1, done: false });
  expect(lib.tree[0].steps.map((s) => s.state)).toEqual(["next", "new", "solved", "new", "new", "new"]);
  expect(lib.tree[1].steps.find((s) => s.slug === "3sum")?.state).toBe("started");
});

it("finishes a topic when all its problems are solved", () => {
  const own = ROADMAP.filter((r) => r.topic === "Hashing");
  const lib = buildLibrary(own.map((r) => ({ ...p("two-sum"), slug: r.slug })), own.map((r) => attempt(1, { slug: r.slug })), [], NOW);
  expect(lib.tree[0]).toMatchObject({ done: true, current: false });
  expect(lib.next?.topic).toBe("Two pointers");
});

it("treats a due problem as unfinished until it's solved again", () => {
  const own = ROADMAP.filter((r) => r.topic === "Hashing");
  const problems = own.map((r) => ({ ...p("two-sum"), slug: r.slug }));
  const old = own.map((r) => attempt(1200, { slug: r.slug }));
  const back = buildLibrary(problems, old, [], NOW);
  expect(back.tree[0]).toMatchObject({ finished: 0, redo: 6, done: false, current: true });
  expect(back.next?.slug).toBe(own[0].slug);
  expect(back.bySlug.get(own[0].slug)).toMatchObject({ solved: true, finished: false, lapsed: true });
  // Years late isn't late work, so it doesn't fill the count on the tab.
  expect(back.due).toEqual([]);
  expect(suggest(back, "")[0]).toMatchObject({ label: "Next in your skill tree", items: [{ slug: own[0].slug, started: true }] });

  const again = buildLibrary(problems, [...old, attempt(0, { slug: own[0].slug })], [], NOW);
  expect(again.tree[0]).toMatchObject({ finished: 1, redo: 5, done: false });
  expect(again.next?.slug).toBe(own[1].slug);
});

it("gives problems outside the tree a topic", () => {
  const tags = (...slugs: string[]) => slugs.map((slug) => ({ slug, name: slug }));
  expect(topicFromTags(tags("array", "hash-table", "sliding-window"))).toBe("Sliding window");
  expect(topicFromTags(tags("hash-table"))).toBe("Hashing");
  expect(topicFromTags(tags("math"))).toBe("math");
  expect(topicFromTags([])).toBe("Other");
  expect(ROADMAP.every((r) => TOPICS.some((t) => t.name === r.topic))).toBe(true);
});

it("writes dates and times the way people say them", () => {
  expect([0, 1, 5, 21, 90].map((d) => ago(NOW - d * DAY, NOW))).toEqual(["Today", "Yesterday", "5 days ago", "3 weeks ago", "3 months ago"]);
  expect([-1, -2, 0, 1, 4, null].map(redo)).toEqual(["1 day late", "2 days late", "Today", "Tomorrow", "In 4 days", ""]);
  expect([5, 60, 75].map(minutes)).toEqual(["5 min", "1 h", "1 h 15 min"]);
  expect([5_000, 3_725_000].map(clock)).toEqual(["0:05", "1:02:05"]);
  expect(slugFromLink("https://leetcode.com/problems/LRU-cache/description/")).toBe("lru-cache");
  expect(slugFromLink("two sum")).toBeNull();
});
