import { expect, it } from "vitest";
import { buildPrompt } from "@/lib/ai/coach";
import { isFromThisApp } from "@/lib/same-origin";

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

it("gives Claude readable problem text and the verdict", () => {
  const prompt = buildPrompt({
    kind: "review", lang: "python3", code: "x = 1",
    problem: { title: "T", difficulty: "Easy", skills: [], content: "<p>n &lt;= 10<sup>5</sup></p>" } as never,
    attempt: { verdict: "Wrong Answer", detail: "Input: 3" } as never,
  });
  expect(prompt).toContain("n <= 10^5");
  expect(prompt).toContain("Wrong Answer\nInput: 3");
});
