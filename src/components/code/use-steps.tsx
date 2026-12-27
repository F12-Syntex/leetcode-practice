"use client";

import { useMemo, useState } from "react";
import { visits, type Trace } from "@/lib/run/moments";
import type { Step, Wrong } from "@/lib/teach/answers";
import { holds } from "@/lib/teach/expression";
import { runsOf } from "@/lib/teach/follow";
import { heldBetween, type Held } from "@/lib/teach/held";
import { draw, type Picture as Drawings, type PicturePlan } from "@/lib/teach/picture";
import { useEscape } from "@/components/ui/use-escape";
import type { Card } from "./margin";
import { StepCard } from "./step-card";
import type { ReadingState } from "./use-reading";

interface Open {
  /** Its id, which it keeps when the code round it changes. */
  step: string;
  /** Which time through these lines. Null for the one that matters most. */
  time: number | null;
}

interface Seen {
  drawings: Drawings;
  held: Held[];
  time: number;
  times: number;
}

/** The moment to draw: the latest one in the stretch where the most of the picture can be drawn. */
function drawLast({ moments }: Trace, plan: PicturePlan, start: number, end: number): Drawings {
  let best: Drawings = [];
  for (let i = end; i >= start && best.length < plan.length; i--) {
    const now = draw(plan, moments[i].vars);
    if (now.length > best.length) best = now;
  }
  return best;
}

function look(trace: Trace | null, s: Step, wrong: Wrong | null, time: number | null): Seen {
  const plan = s.picture ?? [];
  const went = trace ? visits(trace, s.from, s.to) : [];
  if (!trace || !went.length) return { drawings: draw(plan), held: [], time: 0, times: 0 };

  const here = wrong && wrong.line >= s.from && wrong.line <= s.to ? wrong : null;
  const onLine = (i: number) => trace.moments[i].line === here?.line;
  const all = trace.moments.map((_, i) => i).filter(onLine);
  const bad = here ? (all.find((i) => here.when && holds(here.when, trace.moments[i].vars)) ?? all.at(-1)) : undefined;
  const badTime = bad === undefined ? -1 : went.findIndex((v) => v.start <= bad && bad <= v.end);

  const at = time ?? (badTime >= 0 ? badTime : went.length - 1);
  const { start, end } = went[Math.min(at, went.length - 1)];
  // The line has done its work only after its last moment, such as a condition and then what it guards.
  let done = bad ?? end;
  while (done < end && trace.moments[done + 1].line === here?.line) done++;
  const until = at === badTime ? done : end;
  return { drawings: drawLast(trace, plan, start, until), held: heldBetween(trace, start, until), time: at, times: went.length };
}

/** How many step colours there are in globals.css. */
const COLORS = 6;

/** The steps beside the code, and which one is open. While a mistake is `noted` under the code, its step doesn't say it again. */
export function useSteps({ read, now, need, wrongIn, drawing }: ReadingState, code: string, shown: boolean, noted: boolean, onHelp: () => void, onDraw: (id: string) => void) {
  const [open, setOpen] = useState<Open | null>(null);
  const [told, setTold] = useState("");
  const wrong = useMemo(() => wrongIn(code), [wrongIn, code]);
  const steps = shown && now ? now.steps : [];
  const current = steps.find((s) => s.id === open?.step) ?? null;
  // What it did when it ran is only true while the code still does the same.
  const fresh = need.length === 0;
  const seen = useMemo(() => {
    const then = read?.steps.find((s) => s.id === open?.step);
    if (!then) return null;
    const before = wrong && now ? [...now.at].find(([, line]) => line === wrong.line)?.[0] : undefined;
    const it = look(fresh ? read!.trace : null, then, wrong && before ? { ...wrong, line: before } : null, open!.time);
    return { ...it, held: it.held.flatMap((h) => (now?.at.has(h.line) ? [{ line: now.at.get(h.line)!, values: h.values.map((v) => ({ ...v, name: now.names.get(v.name) ?? v.name })) }] : [])) };
  }, [read, now, open, wrong, fresh]);

  useEscape(current !== null, () => setOpen(null));

  const colors: number[] = [];
  steps.forEach((s, i) => s.lines.forEach((n) => (colors[n] = (i % COLORS) + 1)));
  const has = (s: Step) => wrong !== null && s.lines.includes(wrong.line);

  const cards: Card[] = steps.map((s, i) => {
    const bad = has(s) ? wrong : null;
    const isOpen = current === s;
    const run = s.lines.findIndex((n, k) => s.lines[k + 1] !== n + 1);
    const toggle = () => {
      if (bad && !isOpen) onHelp();
      setOpen(isOpen ? null : { step: s.id, time: null });
      if (!isOpen) onDraw(s.id);
    };
    return {
      key: s.id,
      line: s.lines[0],
      to: s.lines[run],
      color: (i % COLORS) + 1,
      node: (
        <StepCard
          number={i + 1}
          color={(i % COLORS) + 1}
          name={s.name}
          where={`${s.lines.length === 1 ? "Line" : "Lines"} ${runsOf(s.lines).replace(/, (?=[^,]*$)/, " and ")}`}
          text={bad && !noted ? (told === bad.ask ? bad.tell : bad.ask) : s.does}
          bad={bad !== null}
          open={isOpen}
          drawing={drawing[s.id] ?? null}
          drawings={isOpen && seen ? seen.drawings : []}
          time={seen?.time ?? 0}
          times={isOpen && seen ? seen.times : 0}
          onTime={(time) => setOpen({ step: s.id, time })}
          onToggle={toggle}
          onDraw={() => onDraw(s.id)}
          onTell={bad && !noted && told !== bad.ask && bad.tell ? () => {
            onHelp();
            setTold(bad.ask);
          } : null}
        />
      ),
    };
  });

  return {
    cards,
    /** The colour of each line, by line number. */
    colors: Array.from(colors, (c) => c ?? 0),
    focus: current ? current.lines : null,
    held: current && fresh ? (seen?.held ?? []) : [],
    look: current && has(current) ? wrong!.line : null,
  };
}
