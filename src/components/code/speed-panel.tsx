"use client";

import { useState } from "react";
import { cx } from "@/components/ui/cx";
import { about, stepsFor } from "@/lib/teach/growth";
import { NoteAction, Thinking } from "./note-box";
import type { Fast } from "./use-speed";

interface Props {
  fast: Fast;
  /** Which of the measured sizes is shown. */
  at: number;
  onAt: (at: number) => void;
  onClose: () => void;
  onAgain: () => void;
}

const FALLBACK = [4, 8, 16, 32, 64, 128, 256, 512];

/** How fast the code is, under the code. The bars beside the lines belong to the same slider. */
export function SpeedPanel({ fast, at, onAt, onClose, onAgain }: Props) {
  const { speed, error, runs } = fast;
  const [plain, setPlain] = useState(3);
  const close = <NoteAction onClick={onClose}>Back to the steps</NoteAction>;

  if (!speed) {
    return (
      <section aria-label="How fast it is" className="max-w-[720px] py-3 pr-4 pl-1 font-sans text-body whitespace-normal">
        {error ? <p role="alert">{error}</p> : <Thinking label="Working out how fast it is" />}
        <div className="mt-3 flex gap-1.5">
          {error && <NoteAction onClick={onAgain}>Try again</NoteAction>}
          {close}
        </div>
      </section>
    );
  }

  const measured = runs.length > 1;
  const sizes = measured ? runs.map((r) => r.size) : FALLBACK;
  const i = measured ? Math.min(at, sizes.length - 1) : plain;
  const n = sizes[i];
  const yours = measured ? Math.max(...runs[i].counts.map((c) => c ?? 0)) : stepsFor(speed.time, n);
  const ways = [{ name: "Yours", time: speed.time, space: speed.space, say: speed.why, steps: yours }, ...speed.others.map((o) => ({ ...o, steps: stepsFor(o.time, n) }))];
  const most = Math.max(1, ...ways.map((w) => w.steps ?? 0));

  return (
    <section aria-label="How fast it is" className="grid max-w-[720px] gap-4 py-3 pr-4 pl-1 font-sans text-body whitespace-normal">
      <p className="text-title font-semibold text-pretty">{speed.says || `Your code takes ${speed.time} time.`}</p>
      {yours !== null && (
        <label className="grid max-w-[320px] gap-0.5">
          <span className="font-semibold tabular-nums">Input of size {n}</span>
          <input type="range" min={0} max={sizes.length - 1} value={i} onChange={(e) => (measured ? onAt : setPlain)(Number(e.target.value))} className="slider w-full" />
          {measured && <span className="text-small text-mute">The bars beside your code show how often each line ran.</span>}
        </label>
      )}
      <ul className="grid gap-3.5">
        {ways.map((w, k) => (
          <li key={w.name} className="grid gap-1">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <span className={cx("font-medium", k > 0 && "text-soft")}>{w.name}</span>
              <span className="text-mute tabular-nums">
                {w.steps !== null && `${k === 0 && measured ? "" : "about "}${about(w.steps)} ${w.steps === 1 ? "step" : "steps"}, `}
                {w.time} time{w.space && `, ${w.space} memory`}
              </span>
            </div>
            {w.steps !== null && <span aria-hidden className={cx("h-2.5 rounded-[4px] transition-[width] duration-200", k === 0 ? "bg-mark-strong" : "bg-edge")} style={{ width: `${Math.max(0.6, (w.steps / most) * 100)}%` }} />}
            <p className="max-w-[66ch] text-pretty text-mute">{w.say}</p>
          </li>
        ))}
      </ul>
      <div>{close}</div>
    </section>
  );
}
