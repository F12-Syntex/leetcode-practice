/** A stretch of the page from top to bottom, in pixels. */
export type Span = [top: number, bottom: number];

const GAP = 10;
const over = ([a, b]: Span, [c, d]: Span) => a < d && b > c;

/**
 * Where a card on the right goes: level with the lines it is about if it can be, and otherwise just under or
 * above them. It never covers those lines when there is a way not to, and covers as little other code as it can.
 */
export function cardSpot({ own, height, room, long }: { own: Span; height: number; /** What can be seen. */ room: Span; /** The lines that reach in under the card. */ long: Span[] }): number {
  const inside = (top: number) => Math.max(room[0] + GAP, Math.min(top, room[1] - height - GAP));
  const cost = (top: number) => {
    const card: Span = [top, top + height];
    return long.filter((l) => over(l, card)).reduce((sum, l) => sum + (over(l, own) ? 100 : 1), 0);
  };
  // Level comes first, so it wins when the others are no better.
  const spots = [own[0], own[1] + GAP, own[0] - height - GAP].map(inside);
  return spots.reduce((best, spot) => (cost(spot) < cost(best) ? spot : best));
}
