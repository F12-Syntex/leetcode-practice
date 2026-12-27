import type { Case, RunResult } from "../types";
import { sameAnswer } from "./cases";
import type { Job } from "./execute";
import type { Trace, Traced } from "./moments";
import { HARNESS } from "./python-source";

/** The little of Pyodide that is used here. */
export interface Python {
  runPython: (code: string) => unknown;
  globals: { get: (name: string) => (raw: string) => string };
}

export interface PythonJob extends Job {
  /** LeetCode's "Python" is Python 2. */
  old: boolean;
}

/** What Python marked as something JSON has no word for. */
const SPECIAL: Record<string, (v: never) => unknown> = {
  $set: (v: unknown[]) => new Set(v),
  $map: (v: [unknown, unknown][]) => new Map(v),
  $object: (v: [string, unknown][]) => Object.fromEntries(v),
  $big: (v: string) => v,
  $float: (v: string) => ({ inf: Infinity, "-inf": -Infinity })[v] ?? NaN,
};
const revive = (_: string, v: unknown) => {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return v;
  const [key, ...more] = Object.keys(v);
  return !more.length && key in SPECIAL ? SPECIAL[key]((v as Record<string, never>)[key]) : v;
};

interface Raw {
  result: Omit<RunResult, "cases"> & { cases: { got: string; printed: string }[] };
  cases: (Omit<Trace, "counts"> & { counts: Record<string, number> })[];
}

/** Gets Python ready to run solutions. */
export function teach(python: Python): (job: PythonJob, watch: false | "all" | "counts") => Traced {
  python.runPython(HARNESS);
  const solve = python.globals.get("solve");
  return ({ code, signature, cases, anyOrder, old }, watch) => {
    const raw = JSON.parse(solve(JSON.stringify({ code, signature, cases: cases.map(({ input }: Case) => ({ input })), old, watch })), revive) as Raw;
    const results = raw.result.cases.map((r, i) => ({ ...r, expected: cases[i].expected, ok: sameAnswer(r.got, cases[i].expected, anyOrder) }));
    return {
      result: { ...raw.result, ok: !raw.result.error && results.every((r) => r.ok !== false), cases: results },
      cases: raw.cases.map((c) => ({ ...c, counts: Array.from({ length: Math.max(0, ...Object.keys(c.counts).map(Number)) + 1 }, (_, n) => c.counts[n] ?? 0) })),
    };
  };
}
