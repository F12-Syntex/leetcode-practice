import type { Completion, CompletionContext, CompletionResult } from "@codemirror/autocomplete";
import { syntaxTree } from "@codemirror/language";
import { MaxPriorityQueue, MinPriorityQueue, PriorityQueue } from "@datastructures-js/priority-queue";
import { Queue } from "@datastructures-js/queue";

/** What a solution can use without an import. The browser's own globals would bury these in noise. */
const GLOBALS: Record<string, unknown> = {
  Array, BigInt, Boolean, Infinity, JSON, Map, Math, NaN, Number, Object, Set, String, Symbol, WeakMap,
  Int32Array, Uint8Array, Float64Array, isNaN, parseFloat, parseInt, structuredClone,
  PriorityQueue, MinPriorityQueue, MaxPriorityQueue, Queue,
  console: { log: console.log },
};

export const scope = () => GLOBALS;

const KINDS: [string, object][] = [
  ["array", Array.prototype],
  ["string", String.prototype],
  ["map", Map.prototype],
  ["set", Set.prototype],
  ["queue", Queue.prototype],
  ["heap", PriorityQueue.prototype],
];
/** Kept by browsers for very old pages. */
const OLD = /^(constructor|anchor|big|blink|bold|fixed|font\w+|italics|link|small|strike|sub|sup|substr|trimLeft|trimRight|toLocale\w+)$/;
/** Used all the time in solutions, so they come first. */
const COMMON = new Set("add at charAt charCodeAt delete dequeue enqueue fill filter forEach front get has includes indexOf join keys length map pop push reduce reverse set shift size slice sort split unshift values".split(" "));

const members: Completion[] = (() => {
  const kinds = new Map<string, { on: string[]; method: boolean }>();
  for (const [kind, proto] of KINDS) {
    for (const [name, d] of Object.entries(Object.getOwnPropertyDescriptors(proto))) {
      if (name.startsWith("_") || OLD.test(name)) continue;
      const seen = kinds.get(name) ?? { on: [], method: typeof d.value === "function" };
      seen.on.push(kind);
      kinds.set(name, seen);
    }
  }
  return [...kinds].map(([label, { on, method }]) => ({ label, detail: on.join(", "), type: method ? "method" : "property", boost: COMMON.has(label) ? 1 : 0 }));
})();

/** The type of a variable isn't known, so after a dot this offers what lists, strings, maps, sets, queues and heaps have. */
export function memberNames(context: CompletionContext): CompletionResult | null {
  const typed = context.matchBefore(/[\w$)\]]\s*\.\w*$/);
  if (!typed) return null;
  const dot = typed.from + typed.text.lastIndexOf(".");
  const inside = syntaxTree(context.state).resolveInner(context.pos, -1).name;
  if (/String|Comment|RegExp|Number/.test(inside)) return null;
  const owner = /[\w$]+\s*$/.exec(context.state.sliceDoc(Math.max(0, dot - 60), dot))?.[0].trim();
  if (owner && (owner in GLOBALS || /^\d+$/.test(owner))) return null;
  return { from: dot + 1, options: members, validFor: /^\w*$/ };
}
