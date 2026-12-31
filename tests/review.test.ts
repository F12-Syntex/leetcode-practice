import { expect, it } from "vitest";
import { Unusable } from "@/lib/teach/answers";
import { proven, readReview, standings } from "@/lib/teach/review";

const MINE = ["def f(a):", "    d = {}", "    for i in a:", "        if i in d:", "            d[i] = d[i] + 1", "        else:", "            d[i] = 1", "    r = []", "    for k in d:", "        r.append(d[k])", "    return r"].join("\n");
const COUNT = { title: "Count in one line", why: "Shorter.", edits: [{ from: 4, to: 7, code: "        d[i] = d.get(i, 0) + 1" }] };
const VALUES = { title: "Return the values", why: "No loop.", edits: [{ from: 8, to: 10, code: "" }, { from: 11, to: 11, code: "return list(d.values())" }] };
const read = (x: object) => readReview(JSON.stringify({ verdict: "Too long.", time: "O(n)", changes: [COUNT, VALUES], ...x }), MINE);

it("works out the better code from the changes", () => {
  const { better, changes } = read({});
  expect(better).toBe("def f(a):\n    d = {}\n    for i in a:\n        d[i] = d.get(i, 0) + 1\n    return list(d.values())");
  expect(changes.every((c) => c.alone)).toBe(true);
  expect(read({ changes: [] })).toMatchObject({ better: "", changes: [] });
});

it("leaves out changes that can't be made", () => {
  expect(read({ changes: [COUNT, { ...VALUES, edits: [{ from: 7, to: 9, code: "x" }] }] }).changes).toHaveLength(1);
  expect(read({ changes: [COUNT, { ...VALUES, edits: [{ from: 9, to: 40, code: "x" }] }] }).changes).toHaveLength(1);
  expect(() => read({ changes: [{ ...COUNT, edits: [{ from: 0, to: 40, code: "x" }] }] })).toThrow(Unusable);
  expect(() => read({ changes: [{ from: 1, to: 2, title: "a", why: "b", code: "old kind" }] })).toThrow("edits");
  expect(() => read({ verdict: "" })).toThrow("verdict");
});

it("keeps only what still works, and knows what needs the ones before it", async () => {
  const works = (bad: (code: string) => boolean) => async (code: string) => {
    if (bad(code)) throw new Unusable("It broke.");
  };
  const one = await proven(read({}), MINE, works((c) => c.includes("list(")));
  expect(one.changes.map((c) => c.title)).toEqual(["Count in one line"]);
  expect(one.better).not.toContain("list(");
  const two = await proven(read({}), MINE, works((c) => c.includes("list(") && !c.includes(".get(")));
  expect(two.changes.map((c) => c.alone)).toEqual([true, false]);
  await expect(proven(read({}), MINE, works(() => true))).rejects.toThrow("It broke.");
  // What is kept can be read again as it is.
  expect(readReview(JSON.stringify(two), MINE)).toEqual(two);
});

it("follows the changes while the code moves on", () => {
  const { changes } = read({});
  expect(standings(changes, MINE, MINE).map((s) => s.state)).toEqual(["open", "open"]);
  const used = MINE.replace(/ {8}if i in d[\s\S]*?= 1\n/, "        d[i] = d.get(i, 0) + 1\n");
  const [a, b] = standings(changes, MINE, `import x\n${used}`);
  expect(a.state).toBe("done");
  expect(b).toMatchObject({ state: "open", edits: [{ from: 6, to: 8 }, { from: 9, to: 9 }] });
  expect(standings(changes, MINE, MINE.replace("if i in d", "if i not in d"))[0].state).toBe("lost");
});
