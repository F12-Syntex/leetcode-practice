import { describe, expect, it } from "vitest";
import { builtIn } from "@/lib/builtin";
import { execute } from "@/lib/run/execute";
import { visits } from "@/lib/run/moments";
import { trace } from "@/lib/run/trace";
import type { Case, Signature } from "@/lib/types";
import { NOW } from "./helpers";
import solutions from "./solutions.json";

const fn = (name: string, params: Record<string, string>, returns: string): Signature => ({
  name, params: Object.entries(params).map(([n, type]) => ({ name: n, type })), returns, isClass: false,
});
const run = (code: string, signature: Signature, input: string, expected: string | null = null) =>
  trace({ code, signature, cases: [{ input, expected }] as Case[], anyOrder: false });

describe("the built-in solutions", () => {
  it.each(solutions as [string, string][])("%s gives the same answers while it is watched", (slug, code) => {
    const { signature, cases, anyOrder } = builtIn(slug, NOW)!;
    const job = { code, signature: signature!, cases, anyOrder };
    const { result, cases: traces } = trace(job);
    expect(result).toEqual(execute(job));
    expect(result.ok).toBe(true);
    expect(traces).toHaveLength(cases.length);
    expect(traces[0].moments.length).toBeGreaterThan(1);
  });
});

const f = fn("f", { a: "integer[]" }, "integer");

it("writes down what each line left behind", () => {
  const code = "var f = function(a) {\n  let sum = 0;\n  for (const x of a) {\n    if (x > 1) sum += x;\n  }\n  return sum;\n};";
  const [t] = run(code, f, "[1,2,3]").cases;
  expect(t.moments.map((m) => [m.line, m.vars.sum])).toEqual([[2, 0], [3, 0], [4, 0], [3, 0], [4, 0], [4, 2], [3, 2], [4, 2], [4, 5], [6, 5]]);
  expect(t.moments.at(-1)!.gives).toEqual({ value: 5 });
  expect(t.counts[3]).toBe(3);
  expect(visits(t, 3, 5)).toHaveLength(3);
});

it("keeps every way of writing a statement working", () => {
  const code = `function f(a) {
  "use strict"
  let n = 0, i = 0
  outer: for (;;) {
    do i++; while (i < 1)
    for (let j = 0, k = 1; j < a.length; j++)
      if (a[j] === 2) continue
      else if (a[j] === 9) break outer
      else n += k
    switch (n) { case 0: n = 5; break; default: { const z = n; n = z } }
    try { if (n) throw new Error("x") } catch ({ message }) { n += message.length } finally { n++ }
    break
  }
  const g = (x) => x ? g(x - 1) + 1 : 0
  const { length: size, ...rest } = a, [first = 7] = a
  class Box { #v = 1; get v() { return this.#v } static make = () => new Box() }
  while (n > 100) n--;
  return (
    n + g(3) + [1, 2].map(x => ({ x })).length + size + first + Box.make().v
  )
}`;
  const s = f;
  expect(run(code, s, "[1,2,3]").result).toEqual(execute({ code, signature: s, cases: [{ input: "[1,2,3]", expected: null }], anyOrder: false }));
  expect(run(code, s, "[1,2,3]").result.error).toBeNull();
});

it("follows nodes from line to line", () => {
  const code = "var f = function(head) {\n  let prev = null;\n  while (head) {\n    const next = head.next;\n    head.next = prev;\n    prev = head;\n    head = next;\n  }\n  return prev;\n};";
  const { result, cases: [t] } = run(code, fn("f", { head: "ListNode" }, "ListNode"), "[1,2,3]");
  expect(result.cases[0].got).toBe("[3,2,1]");
  const last = t.moments.at(-1)!.vars.prev as { items: number[]; ids: number[] };
  expect(last.items).toEqual([3, 2, 1]);
  expect((t.moments[0].vars.head as typeof last).ids).toEqual([...last.ids].reverse());
});

it("sees what a class keeps", () => {
  const code = "class Counter {\n  constructor() { this.n = 0; }\n  add(x) {\n    this.n += x;\n    return this.n;\n  }\n}";
  const { result, cases: [t] } = run(code, { name: "Counter", params: [], returns: "", isClass: true }, '["Counter","add","add"]\n[[],[2],[3]]');
  expect(result.cases[0].got).toBe("[null,2,5]");
  expect(t.moments.at(-1)!.vars).toMatchObject({ n: 5, x: 3 });
});

it("stops a loop that never ends and keeps what it saw", () => {
  const { result, cases: [t] } = run("var f = function(a) {\n  let i = 0;\n  while (true) {\n    i++;\n  }\n};", f, "[1]");
  expect(result.error).toContain("never ends");
  expect(t.moments.length).toBeGreaterThan(100);
  expect(t.cut).toBe(true);
});

it("words a mistake in the code the way running it does", () => {
  expect(run("var f = function(a) { let = ; };", f, "[1]").result.error).toContain("SyntaxError");
  expect(run("var f = function(a) {\n  return a.b.c;\n};", f, "[1]").result.line).toBe(2);
});

describe("visits", () => {
  const trace = (...lines: [number, boolean?][]) => ({ moments: lines.map(([line, test]) => ({ line, vars: {}, test })), counts: [], cut: false });

  it("keeps a condition and what it guards on one line together", () => {
    expect(visits(trace([5, true], [6, true], [6], [7], [5, true], [6, false], [7]), 6, 6)).toEqual([{ start: 1, end: 2 }, { start: 5, end: 5 }]);
  });

  it("counts every round of a loop on one line", () => {
    expect(visits(trace([2, true], [2], [2, true], [2], [2, false]), 2, 2)).toHaveLength(3);
  });
});
