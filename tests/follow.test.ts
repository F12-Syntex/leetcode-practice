import { expect, it } from "vitest";
import { readSteps, type Step } from "@/lib/teach/answers";
import { follow, onlyThese } from "@/lib/teach/follow";
import { sameMeaning } from "@/lib/teach/meaning";

const START = "class Solution(object):\n    def isAnagram(self, s, t):\n        ";
const CODE = `class Solution(object):
    def isAnagram(self, s, t):
        if len(s) != len(t):
            return False

        dict = {}
        for i in s:
            dict[i] = dict.get(i, 0) + 1
        return dict`;
const step = (id: string, from: number, to: number, does = "x"): Step => ({ id, from, to, lines: Array.from({ length: to - from + 1 }, (_, i) => from + i), name: id, does, picture: null });
const STEPS = [step("lengths", 3, 4), step("count", 6, 8, "Counts into `dict`, not dict.get."), step("answer", 9, 9)];
const now = (code: string, lang = "python") => follow(STEPS, CODE, code, lang, START);
const same = (a: string, b: string, lang = "python") => sameMeaning(a, b, lang);

it("sees through comments, spacing, blank lines and prints", () => {
  const f = now(CODE.replace("        dict = {}", "        # count them\n\n        dict={}  # empty").replace("        return dict", "            print(dict)\n        return dict"));
  expect(f.need).toEqual([]);
  expect(f.steps.map((s) => [s.id, s.from, s.to])).toEqual([["lengths", 3, 4], ["count", 8, 10], ["answer", 12, 12]]);
});

it("follows a new name, in the code and in the words", () => {
  const f = now(CODE.replaceAll("dict", "seen"));
  expect(f).toMatchObject({ need: [], changed: [] });
  expect(f.steps[1].does).toBe("Counts into `seen`, not dict.get.");
  expect(same("for i in s:\n  a(i)", "for c in s:\n  a(c)")).toBe(true);
  expect(same("let a = 1;\nf(a)", "let b = 1; // one\nf( b )", "javascript")).toBe(true);
});

it("doesn't take a different meaning for a new name", () => {
  expect(same("x = len(s)", "x = max(s)")).toBe(false);
  expect(same("a = b = 1\nreturn a", "a = b = 1\nreturn b")).toBe(false);
  expect(same("a = 1\nc = 2\nreturn a", "c = 1\nc = 2\nreturn c")).toBe(false);
  expect(same("x = sorted(s, reverse=True)", "x = sorted(s, key=True)")).toBe(false);
  expect(same("a.append(1)", "a.pop(1)")).toBe(false);
  expect(same("if a == b: c()", "if a != b: c()")).toBe(false);
  expect(same("x = '# no'", "x = '# yes'")).toBe(false);
});

it("knows that indents mean something in Python only", () => {
  expect(same("for i in s:\n    a()\n    b()", "for i in s:\n    a()\nb()")).toBe(false);
  expect(same("for i in s:\n    a()", "for i in s:\n  a()")).toBe(true);
  expect(same("{\n a();\n}", "{\n     a();\n}", "java")).toBe(true);
  expect(same("x = a // b", "x = a")).toBe(false);
});

it("only asks about what changed, and the step it was in", () => {
  const f = now(CODE.replace("dict.get(i, 0) + 1", "1").replace("        dict = {}", "        n = len(s)\n        dict = {}"));
  expect(f.steps.map((s) => s.id)).toEqual(["lengths", "answer"]);
  expect(f.changed).toEqual([6, 9]);
  expect(f.need).toEqual([6, 7, 8, 9]);
  expect(onlyThese(f)).toContain("these lines: 6 to 9.");
  expect(onlyThese(f)).toContain("1. lengths (lines 3 to 4)");
});

it("asks nothing when lines were only taken away or moved down", () => {
  expect(now(CODE.replace(/ {8}if[^\n]*\n[^\n]*\n/, ""))).toMatchObject({ need: [], changed: [] });
  expect(now(CODE.replace(/ {8}if[^\n]*\n[^\n]*\n/, "")).steps.map((s) => s.from)).toEqual([4, 7]);
});

it("reads everything the first time, except what LeetCode wrote", () => {
  const f = follow([], START, CODE, "python", START);
  expect(f.need).toEqual([3, 4, 6, 7, 8, 9]);
  expect(onlyThese(f)).toBe("");
});

it("puts new steps between the kept ones", () => {
  const kept = [step("a", 1, 2), step("b", 5, 6)];
  const read = (x: object) => readSteps(JSON.stringify({ steps: [x] }), 6, kept).map((s) => [s.name, s.lines]);
  expect(read({ from: 3, to: 4, name: "new", does: "y" })).toEqual([["a", [1, 2]], ["new", [3, 4]], ["b", [5, 6]]]);
  expect(read({ from: 1, to: 4, name: "a+", does: "y", replaces: [1] })).toEqual([["a+", [1, 2, 3, 4]], ["b", [5, 6]]]);
});
