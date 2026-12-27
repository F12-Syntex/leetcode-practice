import { parseExpressionAt, type Node } from "acorn";
import { isNodes, type Nodes, type Vars } from "../run/moments";

type Any = Node & Record<string, unknown>;

const MATH: Record<string, (...n: number[]) => number> = {
  max: Math.max, min: Math.min, floor: Math.floor, ceil: Math.ceil, abs: Math.abs, round: Math.round, trunc: Math.trunc, sqrt: Math.sqrt,
};

const parsed = new Map<string, Any>();
function read(source: string): Any {
  let node = parsed.get(source);
  if (!node) {
    node = parseExpressionAt(source, 0, { ecmaVersion: "latest" }) as Any;
    if (source.slice(node.end).trim()) throw new SyntaxError(`Can't read ${source}`);
    parsed.set(source, node);
  }
  return node;
}

/** What is behind the first node of a list, or below one node of a tree. */
function from(nodes: Nodes, key: string): unknown {
  const { items, ids } = nodes;
  if (key === "val") return items[0];
  if (nodes.$nodes === "list") return key === "next" ? (items.length > 1 ? { ...nodes, items: items.slice(1), ids: ids.slice(1), loop: undefined } : null) : undefined;
  const side = key === "left" ? 1 : key === "right" ? 2 : 0;
  if (!side) return undefined;
  // Children of missing nodes aren't in the list, so find each node's children by going through it.
  const kids = new Map<number, [number, number]>();
  let next = 1;
  ids.forEach((id, i) => id && kids.set(i, [next++, next++]));
  const out: Nodes = { $nodes: "tree", items: [], ids: [] };
  const queue = [kids.get(0)![side - 1]];
  for (const at of queue) {
    const there = at < ids.length && ids[at] !== 0;
    out.items.push(there ? items[at] : null);
    out.ids.push(there ? ids[at] : 0);
    if (there) queue.push(...kids.get(at)!);
  }
  while (out.ids.at(-1) === 0) {
    out.items.pop();
    out.ids.pop();
  }
  return out.ids.length ? out : null;
}

function member(of: unknown, key: unknown): unknown {
  if (of === null || of === undefined) throw new TypeError(`Nothing to read ${String(key)} from`);
  if (isNodes(of)) return from(of, String(key));
  if (typeof of === "string" || Array.isArray(of)) return key === "length" ? of.length : of[Number(key)];
  if (key === "size" && (of instanceof Map || of instanceof Set)) return of.size;
  // As in Python, where a dictionary is read with brackets.
  if (of instanceof Map) return of.get(key);
  if (of instanceof Set) return undefined;
  return typeof of === "object" && Object.hasOwn(of, String(key)) ? (of as Vars)[String(key)] : undefined;
}

function method(of: unknown, name: string, args: unknown[]): unknown {
  if (of instanceof Map || of instanceof Set) {
    if (name === "has") return of.has(args[0]);
    if (name === "get" && of instanceof Map) return of.get(args[0]);
    if (name === "keys") return [...of.keys()];
    if (name === "values") return [...of.values()];
    if (name === "entries") return [...of.entries()];
  }
  if (typeof of === "string" || Array.isArray(of)) {
    if (name === "includes") return (of as unknown[]).includes(args[0]);
    if (name === "indexOf") return (of as unknown[]).indexOf(args[0]);
    if (name === "slice") return of.slice(...(args as number[]));
    if (name === "at") return of.at(Number(args[0]));
    if (name === "split" && typeof of === "string") return of.split(String(args[0]));
  }
  throw new TypeError(`${name} can't be used here`);
}

const BINARY: Record<string, (a: never, b: never) => unknown> = {
  "+": (a, b) => a + b, "-": (a, b) => a - b, "*": (a, b) => a * b, "/": (a, b) => a / b, "%": (a, b) => a % b, "**": (a, b) => a ** b,
  "<": (a, b) => a < b, ">": (a, b) => a > b, "<=": (a, b) => a <= b, ">=": (a, b) => a >= b,
  "===": (a, b) => same(a, b), "==": (a, b) => same(a, b), "!==": (a, b) => !same(a, b), "!=": (a, b) => !same(a, b),
  "&": (a, b) => a & b, "|": (a, b) => a | b, "^": (a, b) => a ^ b, ">>": (a, b) => a >> b, "<<": (a, b) => a << b,
};
/** Two names for the same node are equal, as they are in the code. */
const same = (a: unknown, b: unknown) => (isNodes(a) && isNodes(b) ? a.ids[0] === b.ids[0] : a === b || (a == null && b == null));

function work(n: Any, vars: Vars): unknown {
  const go = (x: unknown) => work(x as Any, vars);
  const all = (xs: unknown) =>
    (xs as Any[]).flatMap((x) => (x.type === "SpreadElement" ? [...(go(x.argument) as Iterable<unknown>)] : [go(x)]));
  switch (n.type) {
    case "Literal":
      return n.value;
    case "TemplateLiteral":
      return (n.quasis as Any[]).map((q, i) => (q.value as { cooked: string }).cooked + ((n.expressions as Any[])[i] ? String(go((n.expressions as Any[])[i])) : "")).join("");
    case "Identifier": {
      const name = n.name as string;
      if (name === "undefined") return undefined;
      if (name === "Infinity") return Infinity;
      if (!Object.hasOwn(vars, name)) throw new ReferenceError(`${name} isn't there yet`);
      return vars[name];
    }
    case "ThisExpression":
      return vars;
    case "ArrayExpression":
      return all(n.elements);
    case "MemberExpression":
    case "ChainExpression": {
      if (n.type === "ChainExpression") return go(n.expression);
      const of = go(n.object);
      if (n.optional && of == null) return undefined;
      return member(of, n.computed ? go(n.property) : (n.property as Any).name);
    }
    case "UnaryExpression": {
      const v = go(n.argument) as number;
      if (n.operator === "!") return !v;
      if (n.operator === "-") return -v;
      if (n.operator === "+") return +v;
      break;
    }
    case "BinaryExpression": {
      const op = BINARY[n.operator as string];
      if (op) return op(go(n.left) as never, go(n.right) as never);
      break;
    }
    case "LogicalExpression": {
      const left = go(n.left);
      if (n.operator === "&&") return left && go(n.right);
      if (n.operator === "||") return left || go(n.right);
      return left ?? go(n.right);
    }
    case "ConditionalExpression":
      return go(n.test) ? go(n.consequent) : go(n.alternate);
    case "CallExpression": {
      const callee = n.callee as Any;
      if (callee.type !== "MemberExpression" || callee.computed) break;
      const name = (callee.property as Any).name as string;
      const args = all(n.arguments);
      const owner = (callee.object as Any).name;
      if (owner === "Math" && Object.hasOwn(MATH, name)) return MATH[name](...(args as number[]));
      if (owner === "Object" && ["keys", "values", "entries"].includes(name)) return Object[name as "keys"](args[0] as object);
      return method(go(callee.object), name, args);
    }
  }
  throw new SyntaxError("Only simple expressions work here");
}

/** Works out a small JavaScript expression from values that were written down. Nothing is run, so it can come from the AI. */
export const evaluate = (source: string, vars: Vars): unknown => work(read(source), vars);

/** False too when the expression can't be worked out here. */
export function holds(source: string, vars: Vars): boolean {
  try {
    return Boolean(evaluate(source, vars));
  } catch {
    return false;
  }
}
