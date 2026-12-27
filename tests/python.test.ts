import { loadPyodide } from "pyodide";
import { beforeAll, describe, expect, it } from "vitest";
import { visits } from "@/lib/run/moments";
import { teach, type Python } from "@/lib/run/python";
import { builtIn } from "@/lib/builtin";
import { filmOf, readMake, readThink } from "@/lib/teach/lesson";
import { goalsOf, partsDone } from "@/lib/teach/progress";
import type { Signature } from "@/lib/types";
import { IN_PYTHON } from "./answers";
import { NOW } from "./helpers";

let go: ReturnType<typeof teach>;
beforeAll(async () => {
  go = teach((await loadPyodide()) as unknown as Python);
}, 60_000);

const fn = (name: string, params: Record<string, string>, returns: string): Signature => ({
  name, params: Object.entries(params).map(([n, type]) => ({ name: n, type })), returns, isClass: false,
});
const run = (body: string, signature: Signature, input: string, expected: string | null = null, old = false) =>
  go({ code: `class Solution(object):\n${body}`, signature, cases: [{ input, expected }], anyOrder: false, old }, "all");
const f = fn("f", { a: "integer[]" }, "integer");

const ANAGRAM = `class Solution(object):
    def isAnagram(self, s, t):
        if len(s) != len(t):
            return False
        dict = {}
        for i in s:
            dict[i] = dict.get(i, 0) + 1
        dict2 = {}
        for i in t:
            dict2[i] = dict2.get(i, 0) + 1
        return dict == dict2`;

describe("Python in the browser", () => {
  it("checks the examples and writes down each line", () => {
    const p = { signature: fn("isAnagram", { s: "string", t: "string" }, "boolean"), cases: [{ input: '"anagram"\n"nagaram"', expected: "true" }, { input: '"rat"\n"car"', expected: "false" }] };
    const { result, cases } = go({ code: ANAGRAM, signature: p.signature, cases: p.cases, anyOrder: false, old: true }, "all");
    expect(result).toMatchObject({ ok: true, error: null });
    const [t] = cases;
    expect(t.moments[0]).toMatchObject({ line: 3, test: false });
    expect(t.moments.find((m) => m.line === 7)!.vars.dict).toEqual(new Map([["a", 1]]));
    expect(t.moments.at(-1)).toMatchObject({ line: 11, gives: { value: true } });
    // Seven letters, and no eighth time round.
    expect(visits(t, 6, 7)).toHaveLength(7);
    expect(t.counts[7]).toBe(7);
  });

  it("says what went wrong and where, the way LeetCode does", () => {
    const p = { signature: fn("isAnagram", { s: "string", t: "string" }, "boolean"), cases: [{ input: '"anagram"\n"nagaram"', expected: "true" }, { input: '"rat"\n"car"', expected: "false" }] };
    const bad = go({ code: ANAGRAM.replace("dict.get(i, 0)", "dict[i]"), signature: p.signature, cases: p.cases, anyOrder: false, old: false }, false);
    expect(bad.result).toMatchObject({ ok: false, line: 7, error: "KeyError: 'a'\nLine 7 in isAnagram (Solution.py)" });
    expect(run("    def f(self, a)\n        return 1", f, "[1]").result).toMatchObject({ line: 2, error: expect.stringContaining("SyntaxError") });
    expect(run("    def g(self, a):\n        return 1", f, "[1]").result.error).toContain("f is missing");
    expect(run("    def f(self, a):\n        return self.f(a)", f, "[1]").result.error).toContain("RecursionError");
  });

  it("stops a loop that never ends", () => {
    expect(run("    def f(self, a):\n        while True:\n            a[0] += 1", f, "[1]").result.error).toContain("without finishing");
  });

  it("goes deep enough for a long recursion", () => {
    expect(run("    def f(self, a):\n        def go(n):\n            return 0 if n == 0 else 1 + go(n - 1)\n        return go(900)", f, "[1]", "900").result.ok).toBe(true);
  });

  it("reads and gives lists and trees", () => {
    const flip = "    def f(self, head):\n        prev = None\n        while head:\n            head.next, prev, head = prev, head, head.next\n        return prev";
    const { result, cases: [t] } = run(flip, fn("f", { head: "ListNode" }, "ListNode"), "[1,2,3]", "[3,2,1]");
    expect(result.ok).toBe(true);
    expect(t.moments.at(-1)!.vars.prev).toMatchObject({ $nodes: "list", items: [3, 2, 1] });
    expect(run("    def f(self, root):\n        root.left, root.right = root.right, root.left\n        return root", fn("f", { root: "TreeNode" }, "TreeNode"), "[1,2,3]", "[1,3,2]").result.ok).toBe(true);
  });

  it("runs a class of your own, and changes made in place", () => {
    const code = "class Counter2:\n    def __init__(self, n):\n        self.n = n\n    def add(self, k):\n        self.n += k\n        return self.n";
    const { result, cases: [t] } = go({ code, signature: { name: "Counter2", params: [], returns: "", isClass: true }, cases: [{ input: '["Counter2","add","add"]\n[[1],[2],[3]]', expected: "[null,3,6]" }], anyOrder: false, old: false }, "all");
    expect(result.ok).toBe(true);
    expect(t.moments.at(-1)!.vars).toEqual({ n: 6, k: 3 });
    expect(run("    def f(self, a):\n        a.sort()", fn("f", { a: "integer[]" }, "void"), "[2,1]", "[1,2]").result.ok).toBe(true);
  });

  it("does what Python 2 does when that is what LeetCode runs", () => {
    const body = "    def f(self, a):\n        print a\n        n = 7 / 2\n        n /= 2\n        d = {1: 2}\n        for k, v in d.iteritems():\n            n += v\n        if d.has_key(1): n += d.keys()[0]\n        return n + len(range(3) + [1]) + sum(x for x in xrange(3))";
    expect(run(body, f, "[1]", "11", true).result).toMatchObject({ ok: true, cases: [{ got: "11", printed: "[1]" }] });
    expect(run("    def f(self, a):\n        return 7 / 2", fn("f", { a: "integer[]" }, "double"), "[1]", "3.5").result.ok).toBe(true);
  });

  it("knows what is ready on LeetCode, and keeps what was printed", () => {
    const body = "    def f(self, a: List[int]) -> int:\n        print('hi', a)\n        c = Counter(a)\n        q = deque([1])\n        heapify(a)\n        return pow(2, 5, 7) + c[1] + q.popleft() + int(sqrt(4)) + gcd(4, 6)";
    expect(run(body, f, "[1,1]").result.cases[0]).toMatchObject({ got: "11", printed: "hi [1, 1]" });
  });

  it("takes a statement over a few lines as one, and helper functions and comprehensions as they are", () => {
    const body = "    def f(self, a):\n        total = sum([\n            x * 2\n            for x in a\n        ])\n        def twice(n):\n            return n * 2\n        while total > 100: total -= 1\n        return twice(total)";
    const { result, cases: [t] } = run(body, f, "[1,2]", "12");
    expect(result.ok).toBe(true);
    expect(t.moments.map((m) => m.line)).toEqual([3, 7, 9, 8, 10]);
    expect(t.moments[0].vars).toEqual({ a: [1, 2], total: 6 });
  });
});

describe.each([
  ["group-anagrams", builtIn("group-anagrams", NOW)!.signature!, builtIn("group-anagrams", NOW)!.cases],
  ["valid-anagram", fn("isAnagram", { s: "string", t: "string" }, "boolean"), [{ input: '"anagram"\n"nagaram"', expected: "true" }, { input: '"rat"\n"car"', expected: "false" }]],
] as const)("the lesson for %s in Python", (slug, signature, cases) => {
  it("runs, can be watched, and knows how far you are", () => {
    const { think: t, make: m } = IN_PYTHON[slug];
    const think = readThink(JSON.stringify(t));
    const make = readMake(JSON.stringify(m), think.code);
    const at = (code: string) => go({ code, signature, cases: [...cases], anyOrder: true, old: true }, "all");
    const runs = make.parts.map((p) => at(p.code));
    expect(runs.at(-1)!.result).toMatchObject({ ok: true });
    expect(at(think.first!.code).result).toMatchObject({ ok: true });
    const goals = goalsOf(make.parts, runs);
    expect(runs.map((r) => partsDone(goals, r)).at(-1)).toBe(make.parts.length);
    expect(partsDone(goals, runs[1])).toBe(2);
    const frames = filmOf(make, go({ code: think.code, signature, cases: [{ input: think.input, expected: null }], anyOrder: true, old: true }, "all").cases[0]);
    expect(frames.length).toBeGreaterThan(5);
    expect(frames.every((f) => !/[{}]|none/.test(f.say))).toBe(true);
    expect(frames.map((f) => f.say).join("\n")).toMatchSnapshot();
  });
});
