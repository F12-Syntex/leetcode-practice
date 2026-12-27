import { describe, expect, it } from "vitest";
import { CodingClock, PAUSE_MS } from "@/lib/coding-clock";

const S = 1000;
const start = 1_000_000;

describe("the coding clock", () => {
  it("stays at zero until the first key", () => {
    const c = new CodingClock();
    c.advance(start);
    c.advance(start + 600 * S);
    expect(c.total).toBe(0);
    expect(c.going(start)).toBe(false);
  });
  it("counts from key to key, short pauses too", () => {
    const c = new CodingClock();
    c.typed(start);
    c.typed(start + 2 * S);
    c.advance(start + 10 * S);
    c.typed(start + 20 * S);
    expect(c.total).toBe(20 * S);
  });
  it("waits after a long pause, and through a sleeping computer", () => {
    const c = new CodingClock();
    c.typed(start);
    c.advance(start + 3600 * S);
    expect(c.total).toBe(PAUSE_MS);
    c.typed(start + 7200 * S);
    c.advance(start + 7205 * S);
    expect(c.total).toBe(PAUSE_MS + 5 * S);
  });
  it("stops at once when you turn to something else", () => {
    const c = new CodingClock();
    c.typed(start);
    c.stop(start + 3 * S);
    c.advance(start + 20 * S);
    expect(c.total).toBe(3 * S);
    c.typed(start + 60 * S);
    expect(c.total).toBe(3 * S);
  });
});
