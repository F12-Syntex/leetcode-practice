import { expect, it } from "vitest";
import { trace } from "@/lib/run/trace";
import { evaluate, holds } from "@/lib/teach/expression";
import { draw, readPicture, show } from "@/lib/teach/picture";

const one = (raw: object, vars = {}) => draw(readPicture(raw), vars)[0];

it("works out simple expressions and nothing else", () => {
  const vars = { a: [3, 1, 2], i: 1, seen: new Set([3]), m: new Map([["x", [1]]]), s: "abc", o: { k: 2 } };
  const is = (source: string, value: unknown) => expect(evaluate(source, vars)).toEqual(value);
  is("a[i - 1] + a.length", 6);
  is("seen.has(3) && !seen.has(9)", true);
  is("m.get('x')[0]", 1);
  is("[...seen, i]", [3, 1]);
  is("i > 0 ? s.slice(0, i + 1) : ''", "ab");
  is("Math.max(...a)", 3);
  is("o.k", 2);
  is("`${i} of ${a.length}`", "1 of 3");
  for (const bad of ["fetch('x')", "a.constructor", "s.constructor('x')()", "i = 2", "(() => 1)()", "a.push(1)", "Math.constructor('x')", "missing", "new Date()"]) {
    let got: unknown;
    try {
      got = evaluate(bad, vars);
    } catch {}
    expect(got, bad).toBeUndefined();
  }
  expect(holds("missing > 1", vars)).toBe(false);
});

it("draws a row with pointers, a range and marks from what the code held", () => {
  const d = one({ kind: "row", data: "=s", pointers: [{ at: "=left", label: "left" }, { at: "=right", label: "right" }], range: ["=left", "=right"], marks: [{ at: "=right", tone: "bad" }] }, { s: "abca", left: 1, right: 3 });
  expect(d.cells.map((c) => c.text)).toEqual(["a", "b", "c", "a"]);
  expect(d).toMatchObject({ pointers: { 1: ["left"], 3: ["right"] }, range: [1, 3], tones: { 3: "bad" } });
});

it("draws grids, maps, graphs, trees, spans and free shapes", () => {
  expect(one({ kind: "grid", data: "=g", marks: [{ at: "=[r, c]" }, { at: [[0, 0], [1, 1]], tone: "dim" }, { at: "1,0", tone: "bad" }] }, { g: [[1, 0], [0, 1]], r: 0, c: 1 }).tones).toEqual({ "0,1": "on", "0,0": "dim", "1,1": "dim", "1,0": "bad" });
  expect(one({ kind: "map", data: "=m" }, { m: new Map([["a", 1]]) })).toMatchObject({ cells: [{ id: "a" }], values: ["1"] });
  expect(one({ kind: "graph", data: "=n", edges: "=p", directed: true }, { n: 3, p: [[1, 0], [2, 1]] })).toMatchObject({ cells: [{ id: "0" }, { id: "1" }, { id: "2" }], edges: [{ from: "1", to: "0" }, { from: "2", to: "1" }] });
  expect(one({ kind: "graph", data: { a: ["b"], b: ["a", "c"] } }).edges).toHaveLength(2);
  expect(one({ kind: "graph", data: [[1], [0]] }).edges).toHaveLength(1);
  expect(one({ kind: "tree", data: [1, null, 2, 3] }).edges).toEqual([{ from: "0", to: "2", label: "right" }, { from: "2", to: "3", label: "left" }]);
  expect(one({ kind: "spans", data: [[1, 3], [2, 6, "b"]] }).spans).toEqual([[1, 3], [2, 6]]);
  expect(one({ kind: "sketch", data: [{ shape: "box", x: 1, y: 2, w: 500, h: 5, text: "=n" }] }, { n: 7 }).shapes[0]).toMatchObject({ w: 100, text: "7" });
});

it("finds a pointer inside a list and a tree by the node itself", () => {
  const go = (type: string, code: string, input: string) =>
    trace({ code, signature: { name: "f", params: [{ name: "head", type }], returns: "integer", isClass: false }, cases: [{ input, expected: null }], anyOrder: false }).cases[0].moments;
  const list = go("ListNode", "var f = (head) => { let slow = head.next; return slow.val; }", "[5,5,5]")[0];
  expect(one({ kind: "list", data: "=head", pointers: [{ at: "=slow", label: "slow" }] }, list.vars).pointers).toEqual({ 1: ["slow"] });
  const tree = go("TreeNode", "var f = (head) => { let n = head.right.left; return n.val; }", "[1,2,3,null,null,4]")[0];
  const d = one({ kind: "tree", data: "=head", pointers: [{ at: "=n", label: "n" }] }, tree.vars);
  expect(d.cells.find((c) => c.id in d.pointers)!.text).toBe("4");
  expect(evaluate("head.right.left.val", tree.vars)).toBe(4);
  expect(evaluate("head.left.left", tree.vars)).toBeNull();
});

it("leaves out what makes no sense, and pointers that aren't there yet", () => {
  expect(readPicture(null)).toEqual([]);
  expect(readPicture([{ kind: "hologram", data: 1 }, { kind: "row" }, 4])).toEqual([]);
  expect(draw(readPicture({ kind: "row", data: "=later" }))).toEqual([]);
  expect(draw(readPicture({ kind: "bars", data: ["x"] }))).toEqual([]);
  expect(one({ kind: "row", data: [1], pointers: [{ at: "=later", label: "x" }], range: ["=a", 2], marks: "no" })).toMatchObject({ pointers: {}, range: null });
  expect(show([1, null, "a"])).toBe("[1, none, a]");
});
