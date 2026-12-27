import { expect, it } from "vitest";
import { explainError } from "@/lib/explain-error";

const PY = `class Solution(object):
    def isAnagram(self, s, t):
        dict = {}
        for i in s:
            dict[i] = dict[i] + 1
        return dict`;

it("takes a Python error from LeetCode apart", () => {
  const e = explainError("KeyError: 'a'\n    dict[i] = dict[i] + 1\nLine 5 in isAnagram (Solution.py)\nLine 29 in _driver (Solution.py)\nLine 40 in <module> (Solution.py)\n\nInput:\n\"anagram\"\n\"nagaram\"", PY);
  expect(e).toMatchObject({ error: "KeyError: 'a'", line: 5, input: '"anagram"\n"nagaram"' });
  expect(e.means).toContain("looks up `'a'` in `dict`");
});

it("leaves out lines that aren't in your code", () => {
  expect(explainError("TypeError: 'int' object is not iterable\nLine 40 in _driver (Solution.py)", PY).line).toBeNull();
});

it.each([
  ["IndexError: list index out of range", "Positions start at 0"],
  ["NameError: global name 'coutn' is not defined", "`coutn`"],
  ["TypeError: unsupported operand type(s) for +: 'int' and 'str'", "`int` and one of type `str`"],
  ["TypeError: 'NoneType' object has no attribute '__getitem__'", "`None`"],
  ["TypeError: Cannot read properties of undefined (reading '0')", "`undefined`"],
  ["SyntaxError: invalid syntax", "couldn't start"],
  ["Time Limit Exceeded", "too long"],
])("says what %s means", (raw, words) => expect(explainError(raw, PY).means).toContain(words));

it("shows all of an error it doesn't know", () => {
  expect(explainError("something\nodd", PY)).toEqual({ error: "something\nodd", line: null, means: "", input: "" });
});
