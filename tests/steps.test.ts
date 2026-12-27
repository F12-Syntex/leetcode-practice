import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { buildPrompt } from "@/lib/ai/coach";
import { fromSteps, plain, toSteps } from "@/lib/ai/steps";
import { failedTries, mergeNote } from "@/lib/auto-note";
import { PracticeDb } from "@/lib/db";
import { Store } from "@/lib/store";
import { attempt, NOW } from "./helpers";

const ANSWER = "### What you get\nA list, `[2,7]`.\n---\n### What to give back\nTwo places.\n\n- one\n- two";

it("splits an answer into steps and puts it back together", () => {
  const steps = toSteps(ANSWER);
  expect(steps.map((s) => s.title)).toEqual(["What you get", "What to give back"]);
  expect(steps[1].text).toContain("- one\n- two");
  expect(toSteps(fromSteps(steps))).toEqual(steps);
});

it("copes with models that don't keep to the layout", () => {
  expect(toSteps("### One\na\n\n### Two\nb").map((s) => s.title)).toEqual(["One", "Two"]);
  expect(toSteps("---\n### **One**\na\n---\n")).toEqual([{ title: "One", text: "a" }]);
  expect(toSteps("Just words.")).toEqual([{ title: "", text: "Just words." }]);
  expect(toSteps("")).toEqual([]);
});

it("never goes back a step while an answer comes in", () => {
  let most = 0;
  for (let i = 1; i <= ANSWER.length; i++) {
    const steps = toSteps(ANSWER.slice(0, i));
    expect(steps.length).toBeGreaterThanOrEqual(most);
    expect(steps.every((s) => !/^-+$/m.test(s.text) || s.text.includes("two"))).toBe(true);
    most = steps.length;
  }
});

it("takes the Markdown out for a note", () => {
  expect(plain("### How\nUse a **map**.\n---\n```js\nlet a = 1;\n```")).toBe("How. Use a map.\n\nlet a = 1;");
});

it("keeps your own words when a note is written", () => {
  expect(mergeNote("", undefined, "new")).toBe("new");
  expect(mergeNote("Mine.\n", undefined, "new")).toBe("Mine.\n\nnew");
  expect(mergeNote("Mine.\n\nold\n", "old", "new")).toBe("Mine.\n\nnew");
  expect(mergeNote("Mine.\n\nold, edited", "old", "new")).toBeNull();
  expect(mergeNote("", "old", "new")).toBe("new");
});

it("replaces its own part of the note and nothing else", async () => {
  const store = new Store(new PracticeDb("notes-test"));
  await store.saveNote("a", "Mine.", NOW);
  expect(await store.saveWrittenNote("a", "First.", NOW)).toBe("Mine.");
  expect(await store.saveWrittenNote("a", "Second.", NOW)).toBe("Mine.\n\nFirst.");
  expect(await store.note("a")).toBe("Mine.\n\nSecond.");
  await store.saveNote("a", "Mine.\n\nSecond, but better.", NOW);
  expect(await store.saveWrittenNote("a", "Third.", NOW)).toBeNull();
  expect(await store.note("a")).toBe("Mine.\n\nSecond, but better.");
});

it("tells the model what came before", () => {
  const tries = failedTries([attempt(1, { status: "failed", verdict: "Wrong Answer", detail: "Got 3", code: "later" }), attempt(9, { status: "failed", code: "first" }), attempt(0)]);
  expect(tries).toBe("Failed\nfirst\n\nWrong Answer\nGot 3\nlater");
  const ask = { kind: "note", line: 1, title: "T", difficulty: "Easy", topic: "Stack", text: "", lang: "Python3", code: "a", verdict: "Accepted" } as const;
  expect(buildPrompt({ ...ask, about: tries })).toContain("<before>\nFailed");
  expect(buildPrompt({ ...ask, about: "" })).not.toContain("<before>");
});
