import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import manifest from "../extension/manifest.json";
import { buildPrompt } from "@/lib/ai/coach";
import { parseHelp } from "@/lib/ai/request";
import { EXTENSION_ORIGIN } from "@/lib/leetcode/link";
import { isFromExtension, isFromThisApp } from "@/lib/server/same-origin";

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

it.each([
  ["127.0.0.1:47321", EXTENSION_ORIGIN, true],
  ["127.0.0.1:3000", "http://127.0.0.1:3000", false],
  ["127.0.0.1:3000", "chrome-extension://another", false],
  ["evil.example", EXTENSION_ORIGIN, false],
])("extension calls to %s from %s: %s", (host, origin, allowed) => {
  expect(isFromExtension(new Headers({ host, origin }))).toBe(allowed);
});

it("knows the extension by the id its key gives it", () => {
  const hash = createHash("sha256").update(Buffer.from(manifest.key, "base64")).digest("hex").slice(0, 32);
  const id = [...hash].map((h) => "abcdefghijklmnop"[parseInt(h, 16)]).join("");
  expect(EXTENSION_ORIGIN).toBe(`chrome-extension://${id}`);
});

const context = { title: "T", difficulty: "Easy", topic: "Stack", text: "n <= 10^5", lang: "Python3", code: "a = 1\nb = 2", verdict: "Wrong Answer", about: "line 1: a = 1", redo: "" } as const;

it("gives the AI the problem, the verdict and what the code did", () => {
  const prompt = buildPrompt({ ...context, kind: "read" });
  expect(prompt).toContain("n <= 10^5");
  expect(prompt).toContain("1: a = 1\n2: b = 2");
  expect(prompt).toContain("<verdict>\nWrong Answer");
  expect(prompt).toContain("<about>\nline 1: a = 1");
  expect(buildPrompt({ ...context, kind: "read", redo: "Part 2 crashed." })).toContain("Part 2 crashed.");
});

it("keeps a lesson apart from the code of the day", () => {
  const prompt = buildPrompt({ ...context, kind: "lesson" });
  expect(prompt).toContain("has to be in Python3");
  expect(prompt).not.toContain("b = 2");
  expect(prompt).not.toContain("Wrong Answer");
});

it("turns away requests that aren't whole", () => {
  expect(parseHelp({ ...context, kind: "read" })).toMatchObject({ kind: "read", code: "a = 1\nb = 2" });
  expect(parseHelp({ ...context, kind: "hint" })).toBeNull();
  expect(parseHelp({ ...context, kind: "read", about: undefined })).toBeNull();
  expect(parseHelp(null)).toBeNull();
});
