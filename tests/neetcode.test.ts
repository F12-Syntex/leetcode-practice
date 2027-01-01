import { expect, it } from "vitest";
import { neetcodeVideo } from "@/lib/neetcode";
import VIDEOS from "@/lib/neetcode.json";
import { ROADMAP } from "@/lib/roadmap";

it("links a problem to its own video", () => {
  expect(neetcodeVideo({ number: "1", title: "Two Sum" })).toEqual({ found: true, url: "https://www.youtube.com/watch?v=KLlXCFG5TnA" });
});

it("searches YouTube when NeetCode has no video", () => {
  expect(neetcodeVideo({ number: "9999", title: "Cats & Dogs" })).toEqual({
    found: false,
    url: "https://www.youtube.com/results?search_query=LeetCode+9999+Cats+%26+Dogs",
  });
});

it("holds only YouTube ids, under problem numbers", () => {
  for (const [number, id] of Object.entries(VIDEOS)) {
    expect(number).toMatch(/^[1-9]\d*$/);
    expect(id).toMatch(/^[\w-]{11}$/);
  }
});

it("covers the whole skill tree", () => {
  expect(ROADMAP.filter((p) => !neetcodeVideo(p).found).map((p) => p.slug)).toEqual([]);
});
