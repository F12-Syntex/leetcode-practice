import { isNodes, type Moment, type Trace, type Traced } from "../run/moments";
import { holds } from "./expression";
import { builds, type Lesson } from "./lesson";
import { show } from "./picture";

/** What a variable held, in a form where a Set, a Map and an object with the same keys are alike. */
function plain(v: unknown): string {
  if (v instanceof Set || v instanceof Map) return `{${[...v.keys()].map((k) => show(k, 200)).sort().join()}}`;
  if (typeof v === "object" && v !== null && !Array.isArray(v) && !isNodes(v)) return `{${Object.keys(v).sort().join()}}`;
  return `${Array.isArray(v) ? "[" : typeof v} ${show(v, 2_000)}`;
}

/** Everything each variable held, one after the other, for every input. */
type Past = Map<string, string>;
function past(cases: Trace[]): Past {
  const all = new Map<string, string[]>();
  cases.forEach(({ moments }, i) => {
    for (const { vars } of moments) {
      for (const [name, v] of Object.entries(vars)) {
        const held = `${i}:${plain(v)}`;
        const list = all.get(name) ?? all.set(name, []).get(name)!;
        if (list.at(-1) !== held) list.push(held);
      }
    }
  });
  return new Map([...all].map(([name, list]) => [name, list.join("\n")]));
}

/** What the code has to have done by the end of each step that adds code. Null when watching variables can't tell. */
export type Goals = (string[] | null)[];

/** Runs of the lesson's own code after each of those steps become what your code is held against. */
export function goalsOf(lesson: Lesson, runs: Traced[]): Goals {
  const names = new Set<string>();
  let before = "";
  return builds(lesson).map((part, i) => {
    part.watch.forEach((w) => names.add(w));
    const did = past(runs[i].cases);
    const goal = [...names].flatMap((n) => did.get(n) ?? []);
    const key = goal.join("\n\n");
    const tells = goal.length > 0 && key !== before && part.watch.some((w) => did.has(w));
    before = key;
    return tells ? goal : null;
  });
}

/** Whether every goal is met by a variable of its own, whatever that one is called. */
function meets(goal: string[], mine: string[], used = new Set<number>()): boolean {
  if (!goal.length) return true;
  return mine.some((m, i) => {
    if (used.has(i) || m !== goal[0]) return false;
    return meets(goal.slice(1), mine, new Set(used).add(i));
  });
}

/** How many of the steps that add code yours already does. Passing every example is all of them. */
export function partsDone(goals: Goals, mine: Traced): number {
  if (mine.result.ok && mine.result.cases.length && mine.result.cases.every((c) => c.ok)) return goals.length;
  // The last part is only done when the answers are right.
  const did = [...past(mine.cases).values()];
  return goals.slice(0, -1).findLastIndex((g) => g !== null && meets(g, did)) + 1;
}

/** The moment to show: the first where `when` is true and the picture can be drawn, or else the first it can be drawn. */
export function momentFor({ moments }: Trace, when: string, fits: (m: Moment) => boolean): number {
  const right = when ? moments.findIndex((m) => holds(when, m.vars) && fits(m)) : -1;
  return right >= 0 ? right : moments.findIndex(fits);
}

/** What the code did, in a form the AI can read: only what changed on each line. */
export function digest({ moments }: Trace, most = 90): string {
  let last: Record<string, string> = {};
  const lines = moments.slice(0, most).map((m) => {
    const now = Object.fromEntries(Object.entries(m.vars).map(([k, v]) => [k, show(v, 80)]));
    const news = Object.entries(now).filter(([k, v]) => last[k] !== v).map(([k, v]) => `${k} = ${v}`);
    last = now;
    if (m.test !== undefined) news.push(m.test ? "true" : "false");
    if (m.gives) news.push(`returns ${show(m.gives.value, 80)}`);
    return `line ${m.line}${news.length ? `: ${news.join(", ")}` : ""}`;
  });
  if (moments.length > most) lines.push(`and ${moments.length - most} more`);
  return lines.join("\n");
}
