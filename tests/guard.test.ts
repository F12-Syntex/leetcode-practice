import { expect, it } from "vitest";
import { buildPrompt, parseBug } from "@/lib/ai/coach";
import { isFromThisApp } from "@/lib/server/same-origin";

it.each([
  ["localhost:3000", "http://localhost:3000", true],
  ["127.0.0.1:3000", "http://127.0.0.1:3000", true],
  ["localhost:3000", "https://evil.example", false],
  ["localhost:3000", "http://localhost:8080", false],
  ["evil.example", "http://evil.example", false],
  ["localhost:3000", "null", false],
  ["localhost:3000", null, false],
])("host %s from %s: %s", (host, origin, allowed) => {
  expect(isFromThisApp(new Headers({ host, ...(origin ? { origin } : {}) }))).toBe(allowed);
});

const context = { title: "T", difficulty: "Easy", topic: "Stack", text: "n <= 10^5", lang: "python3", code: "a = 1\nb = 2", verdict: "Wrong Answer" } as const;

it("gives Claude the problem, the verdict and the line that was asked about", () => {
  const prompt = buildPrompt({ ...context, kind: "line", line: 2 });
  expect(prompt).toContain("n <= 10^5");
  expect(prompt).toContain("a = 1\n>>> b = 2");
  expect(prompt).toContain("<verdict>\nWrong Answer");
  expect(buildPrompt({ ...context, kind: "hint", line: 2 })).not.toContain(">>>");
});

it("turns away a fix that points outside the code", () => {
  const bug = (line: number, from: number, to: number) => JSON.stringify({ line, question: "Why?", fix: { from, to, code: "", why: "" } });
  expect(parseBug(bug(2, 1, 2), 2)).toMatchObject({ line: 2 });
  expect(parseBug(bug(3, 1, 2), 2)).toBeNull();
  expect(parseBug(bug(1, 2, 1), 2)).toBeNull();
  expect(parseBug("no", 2)).toBeNull();
});
