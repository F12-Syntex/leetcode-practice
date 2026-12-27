"use client";

import { useMemo, useState } from "react";
import { visits, type Trace } from "@/lib/run/moments";
import type { Reading } from "@/lib/teach/answers";
import { holds } from "@/lib/teach/expression";
import { heldBetween, type Held } from "@/lib/teach/held";
import { draw, type Picture as Drawings, type PicturePlan } from "@/lib/teach/picture";
import { useEscape } from "@/components/ui/use-escape";
import type { Card } from "./margin";
import { StepCard } from "./step-card";
import type { ReadingState } from "./use-reading";

interface Open {
  step: number;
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

function look(trace: Trace | null, { steps, wrong }: Reading, { step, time }: Open): Seen {
  const s = steps[step];
  const went = trace ? visits(trace, s.from, s.to) : [];
  if (!trace || !went.length) return { drawings: draw(s.picture), held: [], time: 0, times: 0 };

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
  return { drawings: drawLast(trace, s.picture, start, until), held: heldBetween(trace, start, until), time: at, times: went.length };
}

/** How many step colours there are in globals.css. */
const COLORS = 6;

const written = (lines: number[]) => {
  const runs = lines.reduce<number[][]>((all, n) => (all.at(-1)?.at(-1) === n - 1 ? [...all.slice(0, -1), [...all.at(-1)!, n]] : [...all, [n]]), []);
  const text = runs.map((r) => (r.length === 1 ? `${r[0]}` : `${r[0]} to ${r.at(-1)}`)).join(" and ");
  return { run: runs[0] ?? [], text: `${lines.length === 1 ? "Line" : "Lines"} ${text}` };
};

/** The steps beside the code, and which one is open. While a mistake is `noted` under the code, its step doesn't say it again. */
export function useSteps({ read, stale, moved }: ReadingState, shown: boolean, noted: boolean, onHelp: () => void) {
  const [open, setOpen] = useState<(Open & { at: number }) | null>(null);
  const [told, setTold] = useState(0);
  const at = read?.at ?? 0;
  // A new reading starts closed.
  const now = shown && read && open?.at === at && open.step < read.reading.steps.length ? open : null;
  const seen = useMemo(() => (read && now ? look(read.trace, read.reading, now) : null), [read, now]);

  useEscape(now !== null, () => setOpen(null));

  /** Each step's lines as they are numbered now. */
  const lines = !shown || !read ? [] : read.reading.steps.map((s) => {
    if (!moved) return s.lines;
    const now = s.lines.flatMap((n) => moved.get(n) ?? []);
    // A step whose lines were changed is about code that is gone, so it goes too.
    return now.length === s.lines.length ? now : [];
  });
  const colors: number[] = [];
  lines.forEach((own, i) => own.forEach((n) => (colors[n] = (i % COLORS) + 1)));

  const cards: Card[] = !shown || !read ? [] : read.reading.steps.flatMap((s, i) => {
    if (!lines[i].length) return [];
    const { run, text: where } = written(lines[i]);
    const { wrong } = read.reading;
    const bad = !stale && wrong !== null && wrong.line >= s.from && wrong.line <= s.to ? wrong : null;
    const isOpen = now?.step === i;
    return [{
      key: `${at}-${i}`,
      line: run[0],
      to: run.at(-1)!,
      color: (i % COLORS) + 1,
      node: (
        <StepCard
          number={i + 1}
          color={(i % COLORS) + 1}
          name={s.name}
          where={where}
          text={bad && !noted ? (told === at ? bad.tell : bad.ask) : s.does}
          bad={bad !== null}
          stale={stale}
          open={isOpen}
          drawings={isOpen ? seen!.drawings : []}
          time={seen?.time ?? 0}
          times={isOpen ? seen!.times : 0}
          onTime={(time) => setOpen({ step: i, time, at })}
          onToggle={() => {
            if (bad && !isOpen) onHelp();
            setOpen(isOpen ? null : { step: i, time: null, at });
          }}
          onTell={bad && !noted && told !== at && bad.tell ? () => {
            onHelp();
            setTold(at);
          } : null}
        />
      ),
    }];
  });

  const step = now ? read!.reading.steps[now.step] : null;
  const wrong = read?.reading.wrong;
  return {
    cards,
    /** The colour of each line, by line number. */
    colors: Array.from(colors, (c) => c ?? 0),
    focus: step && !stale ? step.lines : null,
    held: step && !stale ? seen!.held : [],
    look: step && !stale && wrong && wrong.line >= step.from && wrong.line <= step.to ? wrong.line : null,
  };
}
