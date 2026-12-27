import { isNodes, type Vars } from "../run/moments";
import { evaluate } from "./expression";

/**
 * A picture is made of drawings. The AI chooses them and says what they show, so every problem gets its own.
 * Any value in one can be written out, or be "=" and an expression, which is worked out from what the code really held.
 */
export const KINDS = ["row", "bars", "grid", "stack", "queue", "set", "map", "list", "tree", "graph", "spans", "value", "sketch"] as const;
export type Kind = (typeof KINDS)[number];

export const TONES = ["on", "good", "bad", "dim"] as const;
export type Tone = (typeof TONES)[number];

export interface DrawingPlan {
  kind: Kind;
  name: string;
  data: unknown;
  marks: { at: unknown; tone: Tone }[];
  pointers: { at: unknown; label: string }[];
  range: [unknown, unknown] | null;
  edges: unknown;
  directed: boolean;
}
export type PicturePlan = DrawingPlan[];

export interface Cell {
  /** What a tap or a mark calls it: "2", "1,3", or a node's name. */
  id: string;
  text: string;
}
export interface Shape {
  shape: "box" | "circle" | "line" | "arrow" | "text";
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  tone: Tone | null;
}
/** A drawing with everything worked out, ready to be drawn. */
export interface Drawing {
  kind: Kind;
  name: string;
  cells: Cell[];
  tones: Record<string, Tone>;
  pointers: Record<string, string[]>;
  range: [number, number] | null;
  /** How many cells there are across, for a grid. */
  across: number;
  /** The second half of each pair, for a map. */
  values: string[];
  /** Cells that belong together, by id: graph edges, a tree's branches, or a list's way back. */
  edges: { from: string; to: string; label: string }[];
  directed: boolean;
  /** Start and end of each span. */
  spans: [number, number][];
  shapes: Shape[];
}
export type Picture = Drawing[];

const MOST_DRAWINGS = 5;
const MOST_CELLS = 400;
const isObject = (v: unknown): v is Vars => typeof v === "object" && v !== null && !Array.isArray(v);
const asText = (v: unknown, most = 60) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, most) : "");
const tone = (v: unknown): Tone => (TONES.includes(v as Tone) ? (v as Tone) : "on");
const asList = (v: unknown) => (Array.isArray(v) ? v : []);

/** Reads what the AI wrote. Drawings that make no sense are left out. */
export function readPicture(raw: unknown): PicturePlan {
  const list = Array.isArray(raw) ? raw : isObject(raw) && Array.isArray(raw.drawings) ? raw.drawings : raw ? [raw] : [];
  return list
    .filter((d): d is Vars => isObject(d) && KINDS.includes(d.kind as Kind) && d.data !== undefined && d.data !== null)
    .slice(0, MOST_DRAWINGS)
    .map((d) => ({
      kind: d.kind as Kind,
      name: asText(d.name),
      data: d.data,
      marks: asList(d.marks).filter((m) => isObject(m) && m.at !== undefined).map((m) => ({ at: m.at, tone: tone(m.tone) })),
      pointers: asList(d.pointers).filter((p) => isObject(p) && p.at !== undefined).map((p) => ({ at: p.at, label: asText(p.label, 24) })),
      range: Array.isArray(d.range) && d.range.length === 2 ? [d.range[0], d.range[1]] : null,
      edges: d.edges ?? null,
      directed: d.directed === true,
    }));
}

/** Whether it shows what the code held, so it can change as the code runs. */
export const isLive = (plan: PicturePlan) => /"=/.test(JSON.stringify(plan));

/** One value as people write it. */
export function show(v: unknown, most = 24): string {
  const text = write(v);
  return text.length > most ? `${text.slice(0, most - 1)}…` : text;
}
function write(v: unknown): string {
  if (v === undefined || v === null) return "none";
  if (typeof v === "string") return v;
  if (typeof v === "number") return v === Infinity ? "∞" : v === -Infinity ? "−∞" : Number.isInteger(v) ? String(v) : String(Number(v.toFixed(3)));
  if (typeof v !== "object") return String(v);
  if (isNodes(v)) return v.items.map((x) => (x === null ? "·" : write(x))).join(v.$nodes === "list" ? " → " : ", ");
  if (Array.isArray(v)) return `[${v.map(write).join(", ")}]`;
  if (v instanceof Set) return `{${[...v].map(write).join(", ")}}`;
  return `{${(v instanceof Map ? [...v] : Object.entries(v)).map(([k, x]) => `${write(k)}: ${write(x)}`).join(", ")}}`;
}

/** Works out a value: everything that starts with "=" in it, however deep. */
function resolve(v: unknown, vars: Vars): unknown {
  if (typeof v === "string") return v.startsWith("=") && v.length > 1 ? evaluate(v.slice(1), vars) : v;
  if (Array.isArray(v)) return v.map((x) => resolve(x, vars));
  if (isObject(v) && !isNodes(v) && !(v instanceof Map) && !(v instanceof Set)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolve(x, vars)]));
  return v;
}
/** Undefined when it can't be worked out yet, such as a pointer that hasn't been made. */
function attempt(v: unknown, vars: Vars): unknown {
  try {
    return resolve(v, vars);
  } catch {
    return undefined;
  }
}

const items = (v: unknown): unknown[] => {
  if (typeof v === "string") return [...v];
  if (Array.isArray(v)) return v;
  if (isNodes(v)) return v.items;
  if (v instanceof Set) return [...v];
  if (v instanceof Map) return [...v.keys()];
  if (isObject(v)) return Object.keys(v);
  throw new TypeError("Not a list of things");
};
const pairs = (v: unknown): [unknown, unknown][] => {
  if (v instanceof Map) return [...v];
  if (Array.isArray(v)) return v.map((x, i) => (Array.isArray(x) && x.length === 2 ? [x[0], x[1]] : [i, x]));
  if (isObject(v)) return Object.entries(v);
  throw new TypeError("Not a map");
};

/** Turns a plan into drawings, with `vars` for what the code held. Ones that can't be drawn at this moment are left out. */
export function draw(plan: PicturePlan, vars: Vars = {}): Picture {
  return plan.flatMap((d) => {
    try {
      const made = make(d, vars);
      return made.cells.length <= MOST_CELLS ? [made] : [];
    } catch {
      return [];
    }
  });
}

function make(d: DrawingPlan, vars: Vars): Drawing {
  const data = resolve(d.data, vars);
  const out: Drawing = {
    kind: d.kind, name: d.name, cells: [], tones: {}, pointers: {}, range: null, across: 0, values: [], edges: [], directed: d.directed, spans: [], shapes: [],
  };
  const row = (list: unknown[]) => list.map((x, i) => ({ id: String(i), text: show(x, 12) }));
  /** What a mark or a pointer means here. */
  let find = (at: unknown): string[] => {
    if (at instanceof Set || Array.isArray(at)) return [...at].flatMap((x) => find(x));
    return at === undefined || at === null ? [] : [String(at)];
  };

  switch (d.kind) {
    case "row":
    case "stack":
    case "queue":
      out.cells = row(items(data));
      break;
    case "bars":
      out.cells = items(data).map((x, i) => ({ id: String(i), text: String(Number(x)) }));
      if (out.cells.some((c) => c.text === "NaN")) throw new TypeError("Bars need numbers");
      break;
    case "set":
      out.cells = items(data).map((x) => ({ id: show(x), text: show(x, 16) }));
      break;
    case "map": {
      const all = pairs(data);
      out.cells = all.map(([k]) => ({ id: show(k), text: show(k, 16) }));
      out.values = all.map(([, v]) => show(v, 32));
      break;
    }
    case "grid": {
      const rows = items(data).map(items);
      out.across = Math.max(0, ...rows.map((r) => r.length));
      out.cells = rows.flatMap((r, y) => Array.from({ length: out.across }, (_, x) => ({ id: `${y},${x}`, text: r[x] === undefined ? "" : show(r[x], 6) })));
      const one = (at: unknown) => Array.isArray(at) && at.length === 2 && at.every((n) => typeof n === "number");
      const many = find;
      find = (at) => (one(at) ? [(at as number[]).join()] : typeof at === "string" ? [at.replace(/[\s()[\]]/g, "")] : many(at));
      break;
    }
    case "list":
    case "tree": {
      const nodes = isNodes(data) ? data : { items: data === null ? [] : items(data), ids: [] as number[], loop: undefined };
      const there = nodes.items.map((x, i) => (nodes.ids.length ? nodes.ids[i] !== 0 : d.kind === "list" || x !== null));
      out.cells = nodes.items.flatMap((x, i) => (there[i] ? [{ id: String(i), text: show(x, 8) }] : []));
      if (d.kind === "list" && nodes.loop !== undefined) out.edges = [{ from: String(nodes.items.length - 1), to: String(nodes.loop), label: "" }];
      if (d.kind === "tree") {
        let next = 1;
        there.forEach((yes, i) => {
          if (!yes) return;
          for (const side of ["left", "right"]) {
            if (there[next]) out.edges.push({ from: String(i), to: String(next), label: side });
            next++;
          }
        });
      }
      const place = find;
      find = (at) => {
        if (!isNodes(at)) return place(at);
        const i = nodes.ids.indexOf(at.ids[0]);
        return i < 0 ? [] : [String(i)];
      };
      break;
    }
    case "graph": {
      const names = new Set<string>();
      const edge = (from: unknown, to: unknown, label: unknown = "") => {
        [from, to].forEach((n) => names.add(show(n)));
        out.edges.push({ from: show(from), to: show(to), label: label === "" ? "" : show(label, 8) });
      };
      const list = typeof data === "number" ? Array.from({ length: data }, (_, i) => i) : data;
      const next = pairs(Array.isArray(list) ? list.map((x, i) => [Array.isArray(x) ? i : x, Array.isArray(x) ? x : null]) : list);
      next.forEach(([n]) => names.add(show(n)));
      // With edges of its own, `data` only names the nodes.
      const edges = d.edges === null ? null : attempt(d.edges, vars);
      if (Array.isArray(edges)) edges.forEach((e) => Array.isArray(e) && e.length > 1 && edge(e[0], e[1], e[2]));
      else next.forEach(([n, to]) => (to instanceof Set || Array.isArray(to)) && [...to].forEach((t) => (Array.isArray(t) ? edge(n, t[0], t[1]) : edge(n, t))));
      if (!out.directed) {
        const seen = new Set<string>();
        out.edges = out.edges.filter(({ from, to }) => {
          const key = [from, to].sort().join("\n");
          return !seen.has(key) && seen.add(key);
        });
      }
      out.cells = [...names].map((n) => ({ id: n, text: n.slice(0, 8) }));
      break;
    }
    case "spans": {
      const all = items(data).filter((x): x is unknown[] => Array.isArray(x) && x.length > 1);
      out.spans = all.map((x) => [Number(x[0]), Number(x[1])]);
      if (out.spans.flat().some((n) => !Number.isFinite(n))) throw new TypeError("Spans need numbers");
      out.cells = all.map((x, i) => ({ id: String(i), text: x[2] === undefined ? `${show(x[0])} to ${show(x[1])}` : show(x[2]) }));
      break;
    }
    case "value":
      out.cells = [{ id: "0", text: show(data, 60) }];
      break;
    case "sketch":
      out.shapes = items(data).filter(isObject).slice(0, 60).map(shape);
      if (!out.shapes.length) throw new TypeError("Nothing to draw");
      break;
  }

  for (const m of d.marks) for (const id of find(attempt(m.at, vars))) out.tones[id] = m.tone;
  for (const p of d.pointers) for (const id of find(attempt(p.at, vars))) out.pointers[id] = [...(out.pointers[id] ?? []), p.label];
  const range = d.range?.map((x) => Number(attempt(x, vars)));
  if (range?.every(Number.isInteger) && range[0] <= range[1]) out.range = [Math.max(0, range[0]), Math.min(out.cells.length - 1, range[1])];
  return out;
}

const SHAPES = ["box", "circle", "line", "arrow", "text"];
function shape(s: Vars): Shape {
  const n = (v: unknown, most: number, other = 0) => (Number.isFinite(Number(v ?? other)) ? Math.max(-most, Math.min(most, Number(v ?? other))) : other);
  const kind = (SHAPES.includes(s.shape as string) ? s.shape : "text") as Shape["shape"];
  return { shape: kind, x: n(s.x, 100), y: n(s.y, 60), w: n(s.w, 100), h: n(s.h, 60), text: s.text === undefined ? "" : show(s.text, 40), tone: s.tone ? tone(s.tone) : null };
}
