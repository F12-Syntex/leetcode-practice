import { isNodes, visits, type Trace } from "../run/moments";
import { sameAnswer } from "../run/cases";
import type { RunResult } from "../types";
import { code, json, list, need, text, Unusable } from "./answers";
import { indentLike, sameCode } from "./lines";
import { draw, show, type DrawingPlan, type Picture } from "./picture";

/** What a few lines of code do. */
export interface Explained {
  does: string;
  /** The pieces that are hard to read, and what each means. */
  bits: { code: string; means: string }[];
  watch: string;
}

/** The same lines, easier to read. */
export interface Simplified {
  /** Empty when there is nothing to make simpler. */
  code: string;
  say: string;
  /** A question about something that looks wrong in them. It is left as it is. */
  look: string;
}

export function readExplained(answer: string, lines: string): Explained {
  const raw = json(answer);
  const does = text(raw.does);
  need(does, `"does" was missing.`);
  const bits = list(raw.bits).map((b) => ({ code: text(b.code), means: text(b.means) }));
  return { does, bits: bits.filter((b) => b.means && b.code && lines.replace(/\s+/g, "").includes(b.code.replace(/\s+/g, ""))).slice(0, 4), watch: text(raw.watch) };
}

export function readSimplified(answer: string, lines: string): Simplified {
  const raw = json(answer);
  const say = text(raw.say);
  need(say, `"say" was missing.`);
  const simpler = indentLike(lines, code(raw.code).replace(/^\s*\n/, ""));
  return { code: sameCode(simpler, lines) ? "" : simpler, say, look: text(raw.look) };
}

/** Whether two versions of the code gave the same answers. False when that can't be told. Throws Unusable when they didn't. */
export function sameResults(before: RunResult, after: RunResult, anyOrder: boolean): boolean {
  if (before.error || !before.cases.length) return false;
  if (after.error) throw new Unusable(`With the new lines the code stops with "${after.error}". Before, it didn't.`);
  const at = before.cases.findIndex((c, i) => sameAnswer(after.cases[i]?.got ?? "", c.got, anyOrder) !== true);
  if (at >= 0) throw new Unusable(`With the new lines the code gives ${after.cases[at]?.got} for example ${at + 1}. Before, it gave ${before.cases[at].got}. It has to do exactly the same.`);
  return true;
}

/** What some lines held, one time round. */
export interface Round {
  drawings: Picture;
  /** `was` is empty when it is new or didn't change. */
  values: { name: string; now: string; was: string }[];
}

const NAME = /[\p{L}_$][\p{L}\p{N}_$]*/gu;
const MOST_DRAWN = 3;

const plan = (v: unknown, name: string): DrawingPlan | null => {
  const kind = isNodes(v) ? v.$nodes : v instanceof Map ? "map" : v instanceof Set ? "set" : Array.isArray(v) && v.length ? (v.every((r) => Array.isArray(r) && r.length > 0) ? "grid" : "row") : null;
  return kind && { kind, name, data: `=${name}`, marks: [], pointers: [], range: null, edges: null, directed: false };
};

/** Every time the code went through these lines, with what the names in them held at the end of it. Nothing is asked of the AI for this. */
export function roundsOf(trace: Trace, source: string, from: number, to: number): Round[] {
  const names = new Set(source.split("\n").slice(from - 1, to).join("\n").match(NAME));
  return visits(trace, from, to).map(({ start, end }) => {
    const { vars, gives } = trace.moments[end];
    const before = trace.moments[start - 1]?.vars ?? {};
    const drawn: DrawingPlan[] = [];
    const values: Round["values"] = [];
    for (const [name, v] of Object.entries(vars)) {
      if (!names.has(name)) continue;
      const p = plan(v, name);
      if (p && drawn.length < MOST_DRAWN) {
        drawn.push(p);
        continue;
      }
      const [now, was] = [show(v, 40), name in before ? show(before[name], 40) : ""];
      values.push({ name, now, was: was === now ? "" : was });
    }
    if (gives) values.push({ name: "returns", now: show(gives.value, 60), was: "" });
    return { drawings: draw(drawn, vars), values };
  });
}
