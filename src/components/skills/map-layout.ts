import type { Branch } from "@/lib/library";
import { TOPICS } from "@/lib/topics";

/** One square of the grid. A topic is 5 by 3 of them, and a problem 10 by 2. */
export const U = 34;
export const TOPIC = { w: 5, h: 3 };
export const WORLD = { w: 40 * U, h: 21 * U };

export interface Camera {
  x: number;
  y: number;
  k: number;
}
export interface View {
  w: number;
  h: number;
}

/** A line that leaves to the right, turns once at `turn`, and arrives from the left, with rounded corners. */
export function elbow(x1: number, y1: number, x2: number, y2: number, turn: number): string {
  const s = Math.sign(y2 - y1);
  if (!s) return `M${x1} ${y1}H${x2}`;
  const r = Math.min(12, Math.abs(y2 - y1) / 2);
  return `M${x1} ${y1}H${turn - r}Q${turn} ${y1} ${turn} ${y1 + s * r}V${y2 - s * r}Q${turn} ${y2} ${turn + r} ${y2}H${x2}`;
}

export interface Edge {
  from: number;
  to: number;
  path: string;
}
export const EDGES: Edge[] = TOPICS.flatMap((t, to) =>
  t.after.map((from) => {
    const a = TOPICS[from];
    const x = (a.x + TOPIC.w) * U;
    return { from, to, path: elbow(x, (a.y + 1.5) * U, t.x * U, (t.y + 1.5) * U, x + U) };
  }),
);

/** The topic and everything that leads to it. */
export const pathTo = (i: number): number[] => [i, ...TOPICS[i].after.flatMap(pathTo)];

/** Where a topic's problems go, in squares from the topic's corner. On a phone they go under it. */
export function stepSpots(branch: Branch, phone: boolean): { x: number; y: number }[] {
  const n = branch.steps.length;
  const top = Math.floor(1.5 - (3 * n - 1) / 2);
  return branch.steps.map((_, i) => (phone ? { x: 0, y: 6.6 + i * 2.5 } : { x: 7, y: top + 3 * i }));
}

export const centredOn = (x: number, y: number, k: number, view: View): Camera => ({ k, x: view.w / 2 - x * k, y: view.h / 2 - y * k });

/** The first topic starts where the page's text does. */
export const wholeTree = (view: View): Camera => {
  const x0 = Math.min(...TOPICS.map((t) => t.x)) * U;
  const x1 = Math.max(...TOPICS.map((t) => t.x + TOPIC.w)) * U;
  const k = Math.min((view.w - 48) / (x1 - x0), (view.h - 36) / WORLD.h, 1.35);
  return { k, x: 16 - x0 * k, y: view.h / 2 - (WORLD.h / 2) * k };
};

export const onTopic = (i: number, view: View, k: number): Camera => centredOn((TOPICS[i].x + TOPIC.w / 2) * U, (TOPICS[i].y + TOPIC.h / 2) * U, k, view);

/** Frames a topic with its problems. */
export function inside(branch: Branch, view: View, phone: boolean): Camera {
  const spots = stepSpots(branch, phone);
  const top = Math.min(0, spots[0].y);
  const bottom = Math.max(phone ? 0 : 8.5, spots.at(-1)!.y + 2);
  const w = phone ? 10 : 17.5;
  const k = Math.min(phone ? 1.2 : 1.5, (view.w - 32) / (w * U), (view.h - (phone ? 96 : 40)) / ((bottom - top) * U));
  return centredOn((branch.x + w / 2) * U, (branch.y + (top + bottom) / 2) * U - (phone ? 30 / k : 0), k, view);
}

/** Zooms by `factor` while the point at (px, py) stays where it is. */
export function zoomed(cam: Camera, factor: number, px: number, py: number): Camera {
  const k = Math.max(0.3, Math.min(2, cam.k * factor));
  const f = k / cam.k;
  return { k, x: px - (px - cam.x) * f, y: py - (py - cam.y) * f };
}

/** Moves the camera, keeping some of the tree in the middle of the window. */
export const panned = (cam: Camera, dx: number, dy: number, view: View): Camera => ({
  k: cam.k,
  x: Math.max(view.w / 2 - WORLD.w * cam.k, Math.min(view.w / 2, cam.x + dx)),
  y: Math.max(view.h / 2 - WORLD.h * cam.k, Math.min(view.h / 2, cam.y + dy)),
});
