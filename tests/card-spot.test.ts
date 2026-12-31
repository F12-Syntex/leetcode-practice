import { expect, test } from "vitest";
import { cardSpot } from "@/lib/card-spot";

const room: [number, number] = [0, 900];

test("sits level with its lines", () => {
  expect(cardSpot({ own: [300, 400], height: 250, room, long: [] })).toBe(300);
});
test("a long line somewhere else doesn't move it", () => {
  expect(cardSpot({ own: [300, 400], height: 250, room, long: [[40, 60]] })).toBe(300);
});
test("goes under its own lines when they are long", () => {
  expect(cardSpot({ own: [300, 400], height: 250, room, long: [[320, 340]] })).toBe(410);
});
test("goes above them when there is no room under them", () => {
  expect(cardSpot({ own: [700, 860], height: 250, room, long: [[800, 820]] })).toBe(440);
});
test("stays where it can be seen", () => {
  expect(cardSpot({ own: [800, 860], height: 250, room, long: [] })).toBe(640);
  expect(cardSpot({ own: [-500, -400], height: 250, room, long: [] })).toBe(10);
});
