import { CompletionContext, type CompletionResult } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, test } from "vitest";
import { canTidy, languageSupport } from "@/components/code/languages";
import { firstMistake } from "@/components/code/mistake";
import solutions from "./solutions.json";

const state = async (lang: string, doc: string) => EditorState.create({ doc, extensions: await languageSupport(lang) });

async function suggested(lang: string, doc: string): Promise<string[]> {
  const s = await state(lang, doc);
  const sources = s.languageDataAt<(c: CompletionContext) => CompletionResult | null>("autocomplete", doc.length).filter((x) => typeof x === "function");
  return sources.flatMap((source) => source(new CompletionContext(s, doc.length, false))?.options.map((o) => o.label) ?? []);
}

describe("mistakes", () => {
  const good: [string, string][] = [
    ["javascript", "var f = function(nums) {\n    \n};"],
    ["typescript", "function f(nums: number[]): number {\n    \n};"],
    ["python3", "class Solution:\n    def f(self, nums: List[int]) -> int:\n        return 1\n"],
    ["java", "class Solution {\n    public int f(int[] nums) {\n        \n    }\n}"],
    ["cpp", "class Solution {\npublic:\n    int f(vector<int>& nums) {\n        \n    }\n};"],
    ["c", "int f(int* nums, int numsSize) {\n    \n}"],
    ["golang", "func f(nums []int) int {\n    \n}"],
    ["rust", "impl Solution {\n    pub fn f(nums: Vec<i32>) -> i32 {\n        \n    }\n}"],
  ];
  test.each(good)("finds none in good %s", async (lang, code) => {
    expect(firstMistake(await state(lang, code))).toBeNull();
  });

  test("finds none in working solutions", async () => {
    for (const [, code] of solutions) expect(firstMistake(await state("javascript", code)), code).toBeNull();
  });

  test("marks the last thing before something missing", async () => {
    const s = await state("javascript", "function f() {\n  return 1;\n\n");
    expect(firstMistake(s)).toEqual({ from: 25, to: 26 });
  });
});

describe("suggestions", () => {
  test("offers list and map methods after a variable", async () => {
    expect(await suggested("javascript", "const m = new Map();\nm.")).toEqual(expect.arrayContaining(["push", "has", "sort"]));
  });
  test("offers Math's own functions, and nothing from lists", async () => {
    const names = await suggested("javascript", "Math.");
    expect(names).toContain("max");
    expect(names).not.toContain("push");
  });
  test("offers nothing after the dot in a number or in text", async () => {
    expect(await suggested("javascript", "const x = 1.")).not.toContain("push");
    expect(await suggested("javascript", 'const x = "a.')).not.toContain("push");
  });
  test("offers words from the code in Java", async () => {
    expect(await suggested("java", "class A { int counter; int f() { return cou")).toContain("counter");
  });
});

test("every language LeetCode offers has colours, and Python keeps its indents", async () => {
  for (const l of ["kotlin", "csharp", "scala", "dart", "swift", "ruby", "racket", "erlang"]) expect(await languageSupport(l), l).not.toEqual([]);
  expect(canTidy("javascript")).toBe(true);
  expect(canTidy("python3")).toBe(false);
});
