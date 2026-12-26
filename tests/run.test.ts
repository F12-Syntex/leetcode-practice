import { describe, expect, it } from "vitest";
import { builtIn, isBuiltIn } from "@/lib/builtin";
import { ROADMAP } from "@/lib/roadmap";
import { acceptsAnyOrder, describeInput, parseCases, parseSignature, sameAnswer } from "@/lib/run/cases";
import { execute } from "@/lib/run/execute";
import type { Problem } from "@/lib/types";
import solutions from "./solutions.json";

const run = (p: Pick<Problem, "signature" | "cases" | "anyOrder">, code: string) =>
  execute({ code, signature: p.signature!, cases: p.cases, anyOrder: p.anyOrder });

describe("built-in problems", () => {
  it.each(solutions as [string, string][])("%s accepts a right answer and rejects an empty one", (slug, code) => {
    const p = builtIn(slug, 0)!;
    expect(run(p, code)).toMatchObject({ ok: true, error: null });
    expect(run(p, p.snippets[0].code).ok).toBe(false);
  });

  it("are all in the skill tree", () => {
    expect(ROADMAP.filter((p) => isBuiltIn(p.slug))).toHaveLength(27);
    expect(new Set(ROADMAP.map((p) => p.slug)).size).toBe(ROADMAP.length);
  });
});

const meta = (params: [string, string][], returns: string, more = {}) =>
  JSON.stringify({ name: "f", params: params.map(([name, type]) => ({ name, type })), return: { type: returns }, ...more });

describe("reading LeetCode's examples", () => {
  const old = `<pre><strong>Input:</strong> nums = [2,7], target = 9\n<strong>Output:</strong> [0,1]\n<strong>Explanation:</strong> Because.</pre>
    <pre><strong>Input:</strong> nums = [3,3], target = 6\n<strong>Output:</strong> [0,1]</pre><p>You can return the answer in any order.</p>`;
  const recent = `<div class="example-block"><p><strong>Input:</strong> <span class="example-io">s = &quot;a&quot;</span></p>
    <p><strong>Output:</strong> <span class="example-io">&quot;b&quot;</span></p></div>`;
  const design = `<pre><strong>Input</strong>\n[&quot;C&quot;,&quot;get&quot;]\n[[1],[2]]\n<strong>Output</strong>\n[null, 3]\n</pre>`;

  it("pairs inputs with the answers in the text", () => {
    const s = parseSignature(meta([["nums", "integer[]"], ["target", "integer"]], "integer[]"));
    const cases = parseCases("[2,7]\n9\n[3,3]\n6", old, s);
    expect(cases).toEqual([{ input: "[2,7]\n9", expected: "[0,1]" }, { input: "[3,3]\n6", expected: "[0,1]" }]);
    expect(describeInput(cases[0].input, s)).toBe("nums = [2, 7], target = 9");
    expect(acceptsAnyOrder(old)).toBe(true);
    expect(parseCases('"a"', recent, parseSignature(meta([["s", "string"]], "string")))).toEqual([{ input: '"a"', expected: '"b"' }]);
  });

  it("leaves the answer open when the text doesn't match the inputs", () => {
    const s = parseSignature(meta([["s", "string"]], "string"));
    expect(parseCases('"a"\n"b"', recent, s).map((c) => c.expected)).toEqual([null, null]);
  });

  it("runs problems that ask for a class", () => {
    const s = parseSignature(JSON.stringify({ classname: "C", constructor: {}, methods: [] }))!;
    const cases = parseCases('["C","get"]\n[[1],[2]]', design, s);
    expect(run({ signature: s, cases, anyOrder: false }, "class C { constructor(a) { this.a = a } get(b) { return this.a + b } }")).toMatchObject({ ok: true });
  });

  it("doesn't try problems it can't judge", () => {
    expect(parseSignature(meta([["node", "Node"]], "Node"))).toBeNull();
    expect(parseSignature(meta([["head", "ListNode"]], "boolean", { manual: true }))).toBeNull();
    expect(parseSignature("")).toBeNull();
    expect(parseSignature(meta([["a", "list<list<integer>>"]], "list<string>"))).not.toBeNull();
  });
});

describe("execute", () => {
  const one = (params: [string, string][], returns: string, input: string, expected: string) => ({
    signature: parseSignature(meta(params, returns)), cases: [{ input, expected }], anyOrder: false,
  });

  it("checks changes made in place", () => {
    expect(run(one([["a", "integer[]"]], "void", "[2,1]", "[1,2]"), "var f = a => { a.sort() }").ok).toBe(true);
  });
  it("offers the queues LeetCode has", () => {
    const code = "var f = a => { const q = new MinPriorityQueue(); a.forEach(x => q.enqueue(x)); const x = q.dequeue(); return x.element ?? x }";
    expect(run(one([["a", "integer[]"]], "integer", "[3,1,2]", "1"), code)).toMatchObject({ ok: true });
  });
  it("says where a crash came from and keeps what was printed", () => {
    const p = one([["a", "integer[]"]], "integer", "[1]", "1");
    expect(run(p, "var f = a => {\n  return a.b.c;\n}")).toMatchObject({ ok: false, line: 2, error: expect.stringMatching(/TypeError/) });
    expect(run(p, "var f = a => { console.log('hi', a); return 1 }").cases[0].printed).toBe("hi [1]");
    expect(run(p, "var g = 1").error).toMatch(/f is missing/);
    expect(run(p, "var f = (").ok).toBe(false);
  });
  it("stops at a list that loops", () => {
    expect(run(one([["h", "ListNode"]], "ListNode", "[1]", "[1]"), "var f = h => { h.next = h; return h }").error).toMatch(/loop/);
  });
});

it("compares answers", () => {
  expect(sameAnswer("[[2,1],[3]]", "[[3],[1,2]]", true)).toBe(true);
  expect(sameAnswer("[2,1]", "[1,2]", false)).toBe(false);
  expect(sameAnswer("0.333333", "0.33333", false)).toBe(true);
  expect(sameAnswer("2", "2, nums = [1,2,_]", false)).toBeNull();
  expect(sameAnswer("undefined", "1", false)).toBe(false);
});
