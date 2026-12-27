import { Queue } from "@datastructures-js/queue";
import { MaxPriorityQueue, MinPriorityQueue, PriorityQueue } from "@datastructures-js/priority-queue";
import type { Case, CaseResult, RunResult, Signature } from "../types";
import { sameAnswer } from "./cases";

export interface Job {
  code: string;
  signature: Signature;
  cases: Case[];
  anyOrder: boolean;
}

export class ListNode {
  constructor(
    public val: unknown = 0,
    public next: ListNode | null = null,
  ) {}
}

export class TreeNode {
  constructor(
    public val: unknown = 0,
    public left: TreeNode | null = null,
    public right: TreeNode | null = null,
  ) {}
}

/** Longest list read back, so that a loop in it can't run forever. */
const MAX_NODES = 100_000;
const MAX_PRINTED = 2_000;

function toList(values: unknown[]): ListNode | null {
  return values.reduceRight<ListNode | null>((next, val) => new ListNode(val, next), null);
}

function toTree(values: unknown[]): TreeNode | null {
  if (!values.length || values[0] === null) return null;
  const nodes = values.map((v) => (v === null ? null : new TreeNode(v)));
  let next = 1;
  for (const node of nodes) {
    if (!node) continue;
    node.left = nodes[next++] ?? null;
    node.right = nodes[next++] ?? null;
  }
  return nodes[0];
}

function fromList(head: unknown): unknown[] {
  const out: unknown[] = [];
  for (let n = head as ListNode | null; n; n = n.next) {
    if (out.length >= MAX_NODES) throw new Error("The list you returned has a loop in it");
    out.push(n.val);
  }
  return out;
}

function fromTree(root: unknown): unknown[] {
  const out: unknown[] = [];
  const queue = [root as TreeNode | null];
  for (const n of queue) {
    if (queue.length > MAX_NODES) throw new Error("The tree you returned has a loop in it");
    out.push(n ? n.val : null);
    if (n) queue.push(n.left ?? null, n.right ?? null);
  }
  while (out.length && out.at(-1) === null) out.pop();
  return out;
}

const itemType = (type: string) => /^list<(.+)>$/.exec(type)?.[1] ?? (type.endsWith("[]") ? type.slice(0, -2) : null);

function read(value: unknown, type: string): unknown {
  if (type === "ListNode") return toList(value as unknown[]);
  if (type === "TreeNode") return toTree(value as unknown[]);
  const item = itemType(type);
  return item && Array.isArray(value) ? value.map((v) => read(v, item)) : value;
}

function write(value: unknown, type: string): unknown {
  if (type === "ListNode") return fromList(value);
  if (type === "TreeNode") return fromTree(value);
  const item = itemType(type);
  return item && Array.isArray(value) ? value.map((v) => write(v, item)) : value;
}

const asJson = (v: unknown) => JSON.stringify(v) ?? "undefined";

interface Extra {
  globals: Record<string, unknown>;
  /** Called before each case starts. */
  onCase: () => void;
}

/** Runs JavaScript against each case. Only call this in a worker: the code is whatever was typed. */
export function execute({ code, signature, cases, anyOrder }: Job, extra?: Extra): RunResult {
  let printed = "";
  const print = (...args: unknown[]) => {
    if (printed.length > MAX_PRINTED) return;
    printed += args.map((a) => (typeof a === "string" ? a : asJson(a))).join(" ") + "\n";
  };
  const console = { log: print, info: print, warn: print, error: print, debug: print, table: print };
  // LeetCode offers these without an import, so code that uses them has to work here too.
  const globals = { console, ListNode, TreeNode, PriorityQueue, MinPriorityQueue, MaxPriorityQueue, Queue, ...extra?.globals };

  const results: CaseResult[] = [];
  const failed = (error: unknown): RunResult => ({
    ok: false,
    error: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
    line: lineOf(error),
    cases: results,
  });

  let solution: (new (...args: unknown[]) => Record<string, unknown>) & ((...args: unknown[]) => unknown);
  try {
    solution = new Function(...Object.keys(globals), `${code}\n;return typeof ${signature.name} === "undefined" ? undefined : ${signature.name}`)(
      ...Object.values(globals),
    );
  } catch (error) {
    return failed(error);
  }
  if (typeof solution !== "function") return failed(new Error(`${signature.name} is missing. LeetCode calls it by that name`));

  for (const { input, expected } of cases) {
    printed = "";
    extra?.onCase();
    let got: string;
    try {
      const values = input.split("\n").map((l) => JSON.parse(l));
      if (signature.isClass) {
        const [methods, inputs] = values as [string[], unknown[][]];
        const target = new solution(...inputs[0]);
        got = asJson([null, ...methods.slice(1).map((m, i) => {
          if (typeof target[m] !== "function") throw new Error(`${m} is missing from ${signature.name}`);
          return (target[m] as (...a: unknown[]) => unknown)(...inputs[i + 1]) ?? null;
        })]);
      } else {
        const args = values.map((v, i) => read(v, signature.params[i].type));
        const value = solution(...args);
        got = signature.returns === "void"
          ? asJson(write(args[0], signature.params[0].type))
          : asJson(write(value, signature.returns));
      }
    } catch (error) {
      return failed(error);
    }
    results.push({ got, expected, ok: sameAnswer(got, expected, anyOrder), printed: printed.trimEnd() });
  }
  return { ok: results.every((r) => r.ok !== false), error: null, line: null, cases: results };
}

/** Function() puts two lines of its own above the code. */
function lineOf(error: unknown): number | null {
  const found = error instanceof Error && /<anonymous>:(\d+):\d+/.exec(error.stack ?? "");
  const line = found ? Number(found[1]) - 2 : 0;
  return line > 0 ? line : null;
}
