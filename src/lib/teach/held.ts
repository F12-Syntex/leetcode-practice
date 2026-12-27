import type { Trace, Vars } from "../run/moments";
import { show } from "./picture";

export interface Held {
  line: number;
  /** Such as `left` and `3`, with what it was before when it changed. */
  values: { name: string; now: string; was: string }[];
}

const MOST = 3;
const written = (vars: Vars) => Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, show(v, 26)]));

/** What each line did between two moments, for writing beside it. Only what changed, or else it is a wall of text. */
export function heldBetween({ moments }: Trace, start: number, end: number): Held[] {
  const lines = new Map<number, Held>();
  for (let i = start; i <= end && i < moments.length; i++) {
    const m = moments[i];
    const now = written(m.vars);
    const before = i > 0 ? written(moments[i - 1].vars) : {};
    const values = Object.entries(now)
      .filter(([k, v]) => before[k] !== v)
      // Next to a list that changed, what it was says little and takes a lot of room.
      .map(([name, v]) => ({ name, now: v, was: before[name]?.length <= 6 && v.length <= 6 ? before[name] : "" }))
      .slice(0, MOST);
    // What a line changed already says that its condition held.
    if (m.test !== undefined && !values.length) values.push({ name: "", now: m.test ? "yes" : "no", was: "" });
    if (m.gives) values.push({ name: "gives", now: show(m.gives.value, 26), was: "" });
    if (values.length) lines.set(m.line, { line: m.line, values });
  }
  return [...lines.values()];
}
