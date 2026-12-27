import type { RunResult } from "../types";
import { execute, ListNode, TreeNode, type Job } from "./execute";
import { instrument } from "./instrument";
import { NODES, type Moment, type Nodes, type Trace, type Traced, type Vars } from "./moments";

const MOST_STEPS = 2_000_000;
/** How much is written down before the rest is only counted. */
const MOST_MOMENTS = 1_500;
const MOST_VALUES = 250_000;
const LONGEST = 64;
const DEEPEST = 5;

/** Copies what variables hold, so that a later change doesn't change what was written down. */
class Copier {
  used = 0;
  private ids = new WeakMap<object, number>();
  private last = 0;

  private id(node: object) {
    if (!this.ids.has(node)) this.ids.set(node, ++this.last);
    return this.ids.get(node)!;
  }

  private list(head: ListNode): Nodes {
    const out: Nodes = { [NODES]: "list", items: [], ids: [] };
    for (let n: ListNode | null = head; n && out.items.length < LONGEST; n = n.next) {
      const back = out.ids.indexOf(this.id(n));
      if (back >= 0) return { ...out, loop: back };
      out.items.push(this.copy(n.val, 1));
      out.ids.push(this.id(n));
    }
    return out;
  }

  private tree(root: TreeNode): Nodes {
    const out: Nodes = { [NODES]: "tree", items: [], ids: [] };
    const queue: (TreeNode | null)[] = [root];
    for (const n of queue) {
      if (out.items.length >= LONGEST) break;
      out.items.push(n ? this.copy(n.val, 1) : null);
      out.ids.push(n ? this.id(n) : 0);
      if (n) queue.push(n.left ?? null, n.right ?? null);
    }
    while (out.items.length && out.ids.at(-1) === 0) {
      out.items.pop();
      out.ids.pop();
    }
    return out;
  }

  copy(v: unknown, depth = 0): unknown {
    this.used++;
    if (typeof v === "string") return v.length > 300 ? `${v.slice(0, 299)}…` : v;
    if (typeof v === "function" || typeof v === "symbol") return undefined;
    if (typeof v !== "object" || v === null) return v;
    if (v instanceof ListNode) return this.list(v);
    if (v instanceof TreeNode) return this.tree(v);
    if (depth >= DEEPEST) return "…";
    const each = (x: unknown) => this.copy(x, depth + 1);
    if (ArrayBuffer.isView(v)) return [...(v as Uint8Array)].slice(0, LONGEST);
    // Array.from fills the holes in `Array(n)`, which a copy would lose.
    if (Array.isArray(v)) return Array.from(v.slice(0, LONGEST), each);
    if (v instanceof Set) return new Set([...v].slice(0, LONGEST).map(each));
    if (v instanceof Map) return new Map([...v].slice(0, LONGEST).map(([k, x]) => [each(k), each(x)]));
    const listed = (v as { toArray?: () => unknown }).toArray;
    if (typeof listed === "function") {
      const items = listed.call(v);
      if (Array.isArray(items)) return items.slice(0, LONGEST).map(each);
    }
    return Object.fromEntries(Object.entries(v).slice(0, LONGEST).flatMap(([k, x]) => (typeof x === "function" ? [] : [[k, each(x)]])));
  }
}

class Endless extends Error {
  name = "Stopped";
}

/** Runs JavaScript like `execute`, and writes down what every line did. Only call this in a worker. */
export function trace(job: Job): Traced {
  const cases: Trace[] = [];
  let code: string;
  try {
    code = instrument(job.code, job.signature.isClass);
  } catch {
    // The plain run words the mistake the way people know it.
    return { result: execute(job), cases };
  }

  let steps = 0;
  let now: Trace;
  let copier: Copier;
  const count = (line: number) => {
    if (++steps > MOST_STEPS) throw new Endless("It ran two million steps without finishing. Is there a loop that never ends?");
    if (now) now.counts[line] = (now.counts[line] ?? 0) + 1;
  };
  const note = (line: number, read: () => [Vars, unknown], more: Partial<Moment> = {}) => {
    count(line);
    if (!now || now.cut) return;
    if (now.moments.length >= MOST_MOMENTS || copier.used > MOST_VALUES) return void (now.cut = true);
    let held: [Vars, unknown];
    try {
      held = read();
    } catch {
      return;
    }
    const [vars, self] = held;
    const all = self && typeof self === "object" && self !== globalThis ? { ...(self as Vars), ...vars } : vars;
    const kept = Object.entries(all).flatMap(([k, v]) => (typeof v === "function" ? [] : [[k, copier.copy(v)]]));
    now.moments.push({ line, vars: Object.fromEntries(kept), ...more });
  };

  const result: RunResult = execute({ ...job, code }, {
    globals: {
      __t: (line: number, read: () => [Vars, unknown]) => note(line, read),
      __n: (line: number, value: unknown) => (count(line), value),
      __c: (line: number, value: unknown, read: () => [Vars, unknown]) => (note(line, read, { test: Boolean(value) }), value),
      __r: (line: number, value: unknown, read: () => [Vars, unknown]) => (note(line, read, { gives: { value: copier?.copy(value) } }), value),
    },
    onCase: () => {
      steps = 0;
      copier = new Copier();
      cases.push((now = { moments: [], counts: [], cut: false }));
    },
  });
  // Lines that never ran are zero, not holes.
  return { result, cases: cases.map((c) => ({ ...c, counts: Array.from(c.counts, (n) => n ?? 0) })) };
}
