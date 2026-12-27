import { describe, expect, it } from "vitest";
import { readHow, readLesson, readPlay, readReading, readReview, readSpeed, readVerdict, readWrongEarly, Unusable } from "@/lib/teach/answers";
import { draw } from "@/lib/teach/picture";
import { changedLines, movedLines, sameCode } from "@/lib/teach/lines";
import { digest, goalsOf, momentFor, partsDone } from "@/lib/teach/progress";
import { builtIn } from "@/lib/builtin";
import { trace } from "@/lib/run/trace";
import { LESSONS, PLAY, WRONG_WINDOW } from "./answers";
import { NOW } from "./helpers";
import solutions from "./solutions.json";

const setUp = (slug: string) => {
  const p = builtIn(slug, NOW)!;
  const run = (code: string) => trace({ code, signature: p.signature!, cases: p.cases, anyOrder: p.anyOrder });
  const lesson = readLesson(JSON.stringify(LESSONS[slug]));
  const goals = goalsOf(lesson, lesson.parts.map((x) => run(x.code)));
  return { p, run, lesson, goals, done: (code: string) => partsDone(goals, run(code)) };
};

describe.each(Object.keys(LESSONS))("the lesson for %s", (slug) => {
  const { p, run, lesson, done } = setUp(slug);

  it("knows how far its own code is after every part", () => {
    expect(done(p.snippets[0].code)).toBe(0);
    const reached = lesson.parts.map((x) => done(x.code));
    expect(reached.at(-1)).toBe(lesson.parts.length);
    reached.forEach((n, i) => expect(n, `part ${i + 1}`).toBe(i + 1));
  });

  const other = (solutions as [string, string][]).find(([s]) => s === slug)?.[1];
  it.runIf(other)("counts any solution that passes as finished", () => {
    expect(done(other!)).toBe(lesson.parts.length);
  });

  it("has a picture for every question", () => {
    const full = trace({ code: lesson.parts.at(-1)!.code, signature: p.signature!, cases: [{ input: lesson.input, expected: null }], anyOrder: false }).cases[0];
    expect(run(lesson.parts.at(-1)!.code).result.ok).toBe(true);
    for (const part of lesson.parts) {
      const at = momentFor(full, part.when, (m) => draw(part.picture, m.vars).length === part.picture.length);
      expect(at, part.name).toBeGreaterThanOrEqual(0);
      if (part.when) expect(draw(part.picture, full.moments[at].vars)).toHaveLength(part.picture.length);
    }
  });
});

it("recognises the same work under other names and in another shape", () => {
  const { done } = setUp("longest-substring-without-repeating-characters");
  expect(done("var lengthOfLongestSubstring = function(str) {\n  let seen = {}, longest = 0;\n  for (const i in str) seen[str[i]] = Number(i);\n  return longest;\n};")).toBe(2);
  expect(done("var lengthOfLongestSubstring = function(str) {\n  let longest = 0;\n  return longest\n};")).toBe(1);
  expect(done("var lengthOfLongestSubstring = function(str) {\n  let longest = 0\n  for (")).toBe(0);
  expect(done(WRONG_WINDOW)).toBeLessThan(4);
});

it("turns away answers that can't be used, and says why", () => {
  const lesson = LESSONS["merge-intervals"] as { parts: object[] };
  const bad = (change: object) => () => readLesson(JSON.stringify({ ...lesson, parts: [{ ...lesson.parts[0], ...change }, lesson.parts[1]] }));
  expect(bad({ options: [{ text: "a", wrong: "" }, { text: "b", wrong: "" }] })).toThrow("exactly one option");
  expect(bad({ code: "" })).toThrow("Part 1 is missing");
  expect(() => readLesson('{"parts": [')).toThrow(Unusable);
  expect(readLesson(`Here you go:\n\`\`\`json\n${JSON.stringify(lesson)}\n\`\`\``).parts).toHaveLength(3);
  expect(() => readPlay("{}")).toThrow(Unusable);
  expect(readPlay(JSON.stringify(PLAY)).puzzle!.answers).toEqual([["1", "2", "3"], ["2", "3", "4"]]);
});

it("keeps steps inside the code and apart from each other", () => {
  const r = readReading(JSON.stringify({ says: "x", steps: [{ from: 3, to: 5, does: "b" }, { from: 1, to: 3, name: "A", does: "a" }, { from: 6, to: 99, does: "c" }], wrong: { line: 40, ask: "?" } }), 6);
  expect(r.steps.map((s) => s.lines)).toEqual([[1, 2], [3, 4, 5]]);
  expect(r.wrong).toBeNull();
  expect(() => readReading('{"steps": []}', 6)).toThrow(Unusable);
});

it("gives a loop only the lines that no step inside it has", () => {
  const steps = [{ from: 4, to: 8, name: "Loop", does: "a" }, { from: 5, to: 6, does: "b" }, { from: 9, to: 9, does: "c" }, { from: 9, to: 9, does: "d" }];
  expect(readReading(JSON.stringify({ steps }), 9).steps.map((s) => s.lines)).toEqual([[4, 7, 8], [5, 6], [9]]);
});

it("finds the mistake before the rest has arrived", () => {
  const wrong = { line: 2, happened: "It said \"}\".", ask: "What is in {x}?", when: "", tell: "t", more: true };
  const whole = JSON.stringify({ says: "x", wrong, steps: [] });
  expect(readWrongEarly(whole.slice(0, 40), 5)).toBeNull();
  expect(readWrongEarly(whole.slice(0, whole.indexOf('"steps"')), 5)).toEqual(wrong);
  expect(readWrongEarly('{"wrong": null, "steps": [{"line": 1, "ask": "a"}]}', 5)).toBeNull();
});

it("reads an answer to a question, with or without an example", () => {
  expect(readHow('{"say": "Use `set()`.", "code": "```python\\nseen = set()\\n```"}')).toEqual({ say: "Use `set()`.", code: "seen = set()", watch: "" });
  expect(() => readHow('{"code": "x"}')).toThrow("say");
});

it("reads the smaller answers", () => {
  expect(readVerdict('{"done": 9, "say": "x"}', 4).done).toBe(4);
  expect(() => readVerdict('{"done": "all"}', 4)).toThrow(Unusable);
  expect(readSpeed('{"time":"O(n)","why":"w","others":[{"name":"a"}]}')).toMatchObject({ fastest: false, others: [] });
});

it("finds the lines that changed", () => {
  expect(changedLines("a\nb\nc", "a\n  b\nx\nc")).toEqual([3]);
  expect(changedLines("a\nb", "a\nB")).toEqual([2]);
  expect(changedLines("", "a\n\nb")).toEqual([1, 3]);
  expect(sameCode("a = 1", "a=1\n")).toBe(true);
  expect([...movedLines("a\nb\nc", "x\na\nB\n  c")]).toEqual([[1, 2], [3, 4]]);
});

it("tells the AI only what changed on each line", () => {
  const { run } = setUp("longest-substring-without-repeating-characters");
  const text = digest(run(WRONG_WINDOW).cases[0], 5);
  expect(text).toContain("line 2: s = abcabcbb, last = {}");
  expect(text).toMatch(/and \d+ more$/);
});

it("reads a review and finds each change in the better code", () => {
  const mine = "def f(a, b):\n    n = len(a)\n    if a == b:\n        return True\n    return False";
  const better = "def f(a, b):\n    return a == b";
  const change = { from: 3, to: 5, title: "Return it", why: "It is a boolean.", code: "return a == b" };
  const read = (x: object) => readReview(JSON.stringify({ verdict: "Too long.", better, changes: [change], ...x }), mine);
  expect(read({ good: ["Clear", 3], compare: { pick: "other", say: "It is shorter." } })).toMatchObject({ slow: "", good: ["Clear"], changes: [{ lines: [2] }], compare: { pick: "other" } });
  expect(read({ changes: [change, { from: 2, to: 9, title: "x", why: "y" }] }).changes).toHaveLength(1);
  expect(read({ better: "", changes: [] }).better).toBe("");
  expect(() => read({ better: "" })).toThrow("better");
  expect(() => read({ changes: [] })).toThrow("no change");
  expect(() => read({ verdict: "" })).toThrow(Unusable);
});
