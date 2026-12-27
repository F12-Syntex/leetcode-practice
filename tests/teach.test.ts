import { describe, expect, it } from "vitest";
import { readHow, readPlay, readReview, readSpeed, readVerdict, readSteps, readWhy, readDrawing, Unusable } from "@/lib/teach/answers";
import { wordsIn } from "@/lib/glossary";
import { allWords, filmOf, readEarly, readMake, readMeet, readSimpler, readThink } from "@/lib/teach/lesson";
import { draw, type PicturePlan } from "@/lib/teach/picture";
import { changedLines, movedLines, sameCode } from "@/lib/teach/lines";
import { digest, goalsOf, partsDone } from "@/lib/teach/progress";
import { builtIn } from "@/lib/builtin";
import { trace } from "@/lib/run/trace";
import { LESSONS, PLAY, WRONG_WINDOW } from "./answers";
import { NOW } from "./helpers";
import solutions from "./solutions.json";

const text = (x: object) => JSON.stringify(x);
const setUp = (slug: string) => {
  const p = builtIn(slug, NOW)!;
  const run = (code: string) => trace({ code, signature: p.signature!, cases: p.cases, anyOrder: p.anyOrder });
  const { meet, think: t, make: m } = LESSONS[slug];
  const think = readThink(text(t));
  const make = readMake(text(m), think.code);
  const goals = goalsOf(make.parts, make.parts.map((x) => run(x.code)));
  return { p, run, meet: readMeet(text(meet)), think, make, done: (code: string) => partsDone(goals, run(code)) };
};
const drawn = (x: unknown): boolean => (Array.isArray(x) ? x.every(drawn) : typeof x !== "object" || x === null || Object.entries(x).every(([k, v]) => (["picture", "input", "output"].includes(k) && Array.isArray(v) ? draw(v as PicturePlan).length === v.length : drawn(v))));

describe.each(Object.keys(LESSONS))("the lesson for %s", (slug) => {
  const { p, run, meet, think, make, done } = setUp(slug);

  it("knows how far its own code is after every part", () => {
    expect(done(p.snippets[0].code)).toBe(0);
    make.parts.forEach((x, i) => expect(done(x.code), x.name).toBe(i + 1));
  });

  const other = (solutions as [string, string][]).find(([s]) => s === slug)?.[1];
  it.runIf(other)("counts any solution that passes as finished", () => {
    expect(done(other!)).toBe(make.parts.length);
  });

  it("can be drawn, and its code is right", () => {
    expect(drawn([meet, think.first, think.idea])).toBe(true);
    expect(run(think.code).result.ok).toBe(true);
    if (think.first?.code) expect(run(think.first.code).result.ok).toBe(true);
  });

  it("says something at every step it shows", () => {
    const ran = trace({ code: think.code, signature: p.signature!, cases: [{ input: think.input, expected: null }], anyOrder: false });
    const frames = filmOf(make, ran.cases[0]);
    expect(frames.length).toBeGreaterThan(4);
    expect(frames.every((f) => !/[{}]|undefined/.test(f.say) && f.drawings.length > 0)).toBe(true);
    // The last line said is about the answer.
    expect(frames.at(-1)!.say).toBe(filmOf({ ...make, says: [make.says.at(-1)!] }, ran.cases[0]).at(-1)!.say);
  });
});

it("recognises the same work under other names and in another shape", () => {
  const { done } = setUp("longest-substring-without-repeating-characters");
  expect(done("var lengthOfLongestSubstring = function(str) {\n  let seen = {}, longest = 0;\n  for (const i in str) seen[str[i]] = Number(i);\n  return longest;\n};")).toBe(2);
  expect(done("var lengthOfLongestSubstring = function(str) {\n  let longest = 0;\n  return longest\n};")).toBe(1);
  expect(done("var lengthOfLongestSubstring = function(str) {\n  let longest = 0\n  for (")).toBe(0);
  expect(done(WRONG_WINDOW)).toBeLessThan(4);
});

it("shows each phase as soon as it is finished", () => {
  const { meet, think } = LESSONS["number-of-islands"];
  const whole = `\`\`\`json\n${text(meet)}`;
  const at = whole.indexOf('"problem"');
  expect(readEarly(whole.slice(0, at - 20))).toEqual({});
  expect(Object.keys(readEarly(whole.slice(0, at + 60)))).toEqual(["words"]);
  // A brace or a quote inside the text is not the end of anything.
  const tricky = text({ first: { name: 'a "b" }', how: "[", time: "O(n)", slow: "{" }, idea: think.idea, code: "x" });
  expect(readEarly(tricky.slice(0, -4)).first?.name).toBe('a "b" }');
  expect(readEarly(text({ first: null, code: 'say("' }).slice(0, -3))).toEqual({ first: null });
  expect(readEarly("")).toEqual({});
});

it("puts the words the app knows first, and doesn't explain them twice", () => {
  const own = wordsIn("t is an anagram of s");
  const more = [{ word: "anagrams", means: "x", yes: null, no: null }, { word: "Substring window", means: "y", yes: null, no: null }];
  expect(allWords(own, more).map((w) => w.word)).toEqual(["Anagram", "Substring window"]);
  expect(draw(allWords(own, [])[0].yes!.picture)).toHaveLength(3);
});

it("turns away answers that can't be used, and says why", () => {
  const { meet, think, make } = LESSONS["group-anagrams"] as unknown as Record<"meet" | "think" | "make", Record<string, object>>;
  const problem = (change: object) => () => readMeet(text({ ...meet, problem: { ...meet.problem, ...change } }));
  expect(problem({ hand: [] })).toThrow("at least two steps");
  expect(problem({ output: [] })).toThrow("fixed values");
  expect(() => readMeet(text({ problem: meet.problem }))).toThrow('"words"');
  // A question is an extra. The explanation is worth having without it.
  expect(readMeet(text({ ...meet, problem: { ...meet.problem, check: { ask: "?", options: [{ text: "a" }, { text: "b" }] } } })).problem.check).toBeNull();
  expect(() => readThink(text({ ...think, first: { name: "x" } }))).toThrow("or has to be null");
  expect(() => readThink(text({ ...think, code: "" }))).toThrow("finished solution");
  expect(() => readMake(text({ ...make, parts: [] }), "x")).toThrow('"parts"');
  expect(() => readMake(text({ ...make, parts: [{ name: "a" }, { name: "b", write: "c" }] }), "x")).toThrow("Part 1");
  expect(readMake(text(make), "the solution").parts.at(-1)!.code).toBe("the solution");
  expect(() => readMeet('{"words": [')).toThrow(Unusable);
  expect(readSimpler('{"say": "Take two letters.", "question": null}')).toMatchObject({ picture: [], question: null });
  expect(() => readSimpler("{}")).toThrow(Unusable);
  expect(() => readPlay("{}")).toThrow(Unusable);
  expect(readPlay(text(PLAY)).puzzle!.answers).toEqual([["1", "2", "3"], ["2", "3", "4"]]);
});

it("keeps steps inside the code and apart from each other", () => {
  const steps = readSteps(JSON.stringify({ steps: [{ from: 3, to: 5, does: "b" }, { from: 1, to: 3, name: "A", does: "a" }, { from: 6, to: 99, does: "c" }] }), 6);
  expect(steps.map((s) => s.lines)).toEqual([[1, 2], [3, 4, 5]]);
  expect(() => readSteps('{"steps": []}', 6)).toThrow(Unusable);
});

it("gives a loop only the lines that no step inside it has", () => {
  const steps = [{ from: 4, to: 8, name: "Loop", does: "a" }, { from: 5, to: 6, does: "b" }, { from: 9, to: 9, does: "c" }, { from: 9, to: 9, does: "d" }];
  expect(readSteps(JSON.stringify({ steps }), 9).map((s) => s.lines)).toEqual([[4, 7, 8], [5, 6], [9]]);
});

it("needs a line and a question for a mistake", () => {
  expect(readWhy('{"line": 2, "ask": "What is in x?", "more": true}', 5)).toMatchObject({ line: 2, tell: "", more: true });
  expect(() => readWhy('{"line": 40, "ask": "?"}', 5)).toThrow(Unusable);
  expect(() => readDrawing('{"picture": []}')).toThrow(Unusable);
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
