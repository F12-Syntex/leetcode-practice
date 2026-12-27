import type { Drawing } from "./picture";

export interface Spot {
  x: number;
  y: number;
}
export interface Laid {
  spots: Record<string, Spot>;
  width: number;
  height: number;
}

/** Places a tree's nodes: each in a column of its own, left to right, and one row down for each level. */
export function layTree({ cells, edges }: Drawing, step: number): Laid {
  const kids = new Map<string, { left?: string; right?: string }>();
  for (const e of edges) kids.set(e.from, { ...kids.get(e.from), [e.label]: e.to });
  const spots: Record<string, Spot> = {};
  let column = 0;
  let deepest = 0;
  const go = (id: string | undefined, depth: number) => {
    if (id === undefined) return;
    go(kids.get(id)?.left, depth + 1);
    spots[id] = { x: (column++ + 0.5) * step, y: (depth + 0.5) * step * 1.15 };
    deepest = Math.max(deepest, depth);
    go(kids.get(id)?.right, depth + 1);
  };
  go(cells[0]?.id, 0);
  return { spots, width: Math.max(1, column) * step, height: (deepest + 1) * step * 1.15 };
}

/** Places a graph's nodes: in columns along the arrows when they never lead back, or else in a ring. */
export function layGraph({ cells, edges, directed }: Drawing, step: number): Laid {
  const ids = cells.map((c) => c.id);
  const level = directed || edges.length === ids.length - 1 ? levels(ids, edges) : null;
  const spots: Record<string, Spot> = {};
  const room = step * 1.7;
  if (level) {
    const rows: string[][] = [];
    ids.forEach((id) => (rows[level[id]] ??= []).push(id));
    const most = Math.max(...rows.map((c) => c.length));
    rows.forEach((row, y) => row.forEach((id, i) => (spots[id] = { x: (i + (most - row.length) / 2 + 0.5) * step * 1.4, y: (y + 0.5) * room })));
    return { spots, width: most * step * 1.4, height: rows.length * room };
  }
  const r = Math.max(step * 1.1, (ids.length * step * 1.5) / (2 * Math.PI));
  ids.forEach((id, i) => {
    const turn = (i / ids.length) * 2 * Math.PI - Math.PI / 2;
    spots[id] = { x: r + step / 2 + r * Math.cos(turn), y: r + step / 2 + r * Math.sin(turn) };
  });
  return { spots, width: 2 * r + step, height: 2 * r + step };
}

/** How far each node is from a start, counting the longest way. Null when the arrows go round in a loop. */
function levels(ids: string[], edges: Drawing["edges"]): Record<string, number> | null {
  const into = Object.fromEntries(ids.map((id) => [id, 0]));
  const next = new Map<string, string[]>();
  for (const { from, to } of edges) {
    into[to]++;
    next.set(from, [...(next.get(from) ?? []), to]);
  }
  const level: Record<string, number> = {};
  const queue = ids.filter((id) => !into[id]);
  queue.forEach((id) => (level[id] = 0));
  for (const id of queue) {
    for (const to of next.get(id) ?? []) {
      level[to] = Math.max(level[to] ?? 0, level[id] + 1);
      if (--into[to] === 0) queue.push(to);
    }
  }
  return queue.length === ids.length ? level : null;
}

/** Puts spans that overlap on rows of their own. */
export function laySpans(spans: [number, number][]): { row: number[]; rows: number } {
  const ends: number[] = [];
  const row = spans.map(() => 0);
  spans.map((s, i) => [...s, i]).sort((a, b) => a[0] - b[0]).forEach(([start, end, i]) => {
    const free = ends.findIndex((e) => e < start);
    row[i] = free < 0 ? ends.length : free;
    ends[row[i]] = end;
  });
  return { row, rows: ends.length };
}
