import { expect, it } from "vitest";
import type { Trace } from "@/lib/run/moments";
import { applyEdits, editView, indentLike, level } from "@/lib/teach/lines";
import { readExplained, readSimplified, roundsOf, sameResults } from "@/lib/teach/part";

const LINES = "        if x in seen:\n            return True";
const ran = (...got: string[]) => ({ ok: true, error: null, line: null, cases: got.map((g) => ({ got: g, expected: null, ok: null })) }) as never;
const stopped = { ok: false, error: "KeyError: 'a'", line: 2, cases: [] } as never;

it("keeps only pieces that are in the lines", () => {
  const read = readExplained(JSON.stringify({ does: "Looks it up.", bits: [{ code: "x in seen", means: "a" }, { code: "seen.add", means: "b" }] }), LINES);
  expect(read.bits.map((b) => b.code)).toEqual(["x in seen"]);
  expect(() => readExplained("{}", LINES)).toThrow("does");
});

it("puts back an indent that was left out", () => {
  expect(readSimplified('{"code":"return x in seen","say":"s"}', LINES).code).toBe("        return x in seen");
  expect(readSimplified('{"code":"        return x in seen","say":"s"}', LINES).code).toBe("        return x in seen");
  expect(indentLike(LINES, "a:\n\n    b")).toBe("        a:\n\n            b");
  expect(level(LINES)).toBe("if x in seen:\n    return True");
});

it("sees the same lines again as nothing to change", () => {
  expect(readSimplified(JSON.stringify({ code: LINES, say: "It's fine." }), LINES).code).toBe("");
});

it("makes several edits at once, and leaves no empty line where some went", () => {
  expect(applyEdits("a\nb\nc\nd", [{ from: 1, to: 1, code: "x\na" }, { from: 2, to: 3, code: "" }])).toBe("x\na\nd");
});

it("shows an edit as lines that go and lines that come", () => {
  expect(editView("class A:\nb", { from: 1, to: 1, code: "import x\nclass A:" })).toEqual({ gone: [], added: [{ after: 0, code: "import x" }] });
  expect(editView("a\nb\nc\nd", { from: 2, to: 4, code: "x\ny\nd" })).toEqual({ gone: [2, 3], added: [{ after: 3, code: "x\ny" }] });
  expect(editView("a\nb\nc", { from: 2, to: 3, code: "" })).toEqual({ gone: [2, 3], added: [] });
  expect(editView("a\nb\nc", { from: 2, to: 2, code: "z" })).toEqual({ gone: [2], added: [{ after: 2, code: "z" }] });
});

it("turns away simpler lines that do something else, also when both are wrong", () => {
  expect(sameResults(ran("true", "false"), ran("true", "false"), false)).toBe(true);
  expect(() => sameResults(ran("true", "false"), ran("true", "true"), false)).toThrow("example 2");
  expect(() => sameResults(ran("1"), stopped, false)).toThrow("KeyError");
  expect(sameResults(ran("[1,2]"), ran("[2,1]"), true)).toBe(true);
  expect(sameResults(stopped, ran("1"), false)).toBe(false);
});

it("shows what the lines held each time round, and only names that are in them", () => {
  const code = "def f(a):\n    n = 0\n    for x in a:\n        n += x\n    return n";
  const trace: Trace = { counts: [], cut: false, moments: [
    { line: 2, vars: { a: [3, 4], n: 0 } }, { line: 3, vars: { a: [3, 4], n: 0, x: 3 } }, { line: 4, vars: { a: [3, 4], n: 3, x: 3 } },
    { line: 3, vars: { a: [3, 4], n: 3, x: 4 } }, { line: 4, vars: { a: [3, 4], n: 7, x: 4 } }, { line: 5, vars: { a: [3, 4], n: 7, x: 4 }, gives: { value: 7 } },
  ] };
  const rounds = roundsOf(trace, code, 3, 4);
  expect(rounds).toHaveLength(2);
  expect(rounds[1].values).toEqual([{ name: "n", now: "7", was: "3" }, { name: "x", now: "4", was: "3" }]);
  expect(rounds[0].drawings.map((d) => d.name)).toEqual(["a"]);
  expect(roundsOf(trace, code, 5, 5)[0].values.at(-1)).toEqual({ name: "returns", now: "7", was: "" });
  expect(roundsOf(trace, code, 1, 1)).toEqual([]);
});
