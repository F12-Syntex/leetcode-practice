import { describe, expect, it } from "vitest";
import { WORDS, wordsIn } from "@/lib/glossary";
import { draw, readPicture } from "@/lib/teach/picture";

describe("the words that get explained", () => {
  it("finds whole words, in any form", () => {
    const say = (text: string) => wordsIn(text).map((w) => w.say.split(" ").slice(0, 3).join(" "));
    expect(say("return true if t is an anagram of s")).toEqual(["Two words are"]);
    expect(say("Group the Anagrams together")).toHaveLength(1);
    expect(say("a leaflet in a prefixed box")).toEqual([]);
    expect(say("the root of a binary search tree")).toHaveLength(1);
  });
  it.each(WORDS.map((w) => [w.find, w] as const))("draws an example for %s", (_, w) => {
    const plan = readPicture(w.picture);
    const drawn = draw(plan);
    expect(drawn).toHaveLength(w.picture.length);
    // Every mark lands on something that is there.
    drawn.forEach((d, i) => expect(Object.keys(d.tones).length).toBeGreaterThanOrEqual(plan[i].marks.length ? 1 : 0));
    expect(() => new RegExp(w.find)).not.toThrow();
  });
});
