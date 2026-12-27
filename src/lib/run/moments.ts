import type { RunResult } from "../types";

export type Vars = Record<string, unknown>;

/** Marks a linked list or a tree among copied values. */
export const NODES = "$nodes";
export interface Nodes {
  [NODES]: "list" | "tree";
  /** In order from the head, or level by level from the root with null for a missing child. */
  items: unknown[];
  /** The same number is the same node, so a pointer can be found in a list that is drawn. 0 is a missing child. */
  ids: number[];
  /** Where the last node leads back to. */
  loop?: number;
}
export const isNodes = (v: unknown): v is Nodes => typeof v === "object" && v !== null && NODES in v;

/** One line having just run, and what everything held then. */
export interface Moment {
  line: number;
  vars: Vars;
  /** What the condition on this line came to. */
  test?: boolean;
  gives?: { value: unknown };
}

/** What one input made the code do. */
export interface Trace {
  moments: Moment[];
  /** How often each line ran, by line number. */
  counts: number[];
  /** Too much happened to write it all down. The counts still have everything. */
  cut: boolean;
}

export interface Traced {
  result: RunResult;
  /** One for each input that was started. */
  cases: Trace[];
}

/** Each time the code went through some lines, as ranges of moments: every pass of a loop, or every call. */
export function visits({ moments }: Trace, from: number, to: number): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = [];
  let open: { start: number; end: number } | null = null;
  moments.forEach((m, i) => {
    if (m.line < from || m.line > to) return void (open = null);
    // What a condition guards can be on its own line, as in `if (x) y = 1`. That is still the same time round.
    const same = open && moments[i - 1].line === m.line && m.test === undefined;
    // Back at an earlier line without leaving: the next time round.
    if (same) open!.end = i;
    else if (!open || m.line <= moments[open.start].line) out.push((open = { start: i, end: i }));
    else open.end = i;
  });
  return out;
}
