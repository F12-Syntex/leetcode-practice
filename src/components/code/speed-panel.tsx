"use client";

import { useState, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { about, stepsFor } from "@/lib/teach/growth";
import { TimerIcon } from "@/components/ui/icons";
import { CloseButton, NoteAction, Thinking } from "./note-box";
import type { Fast } from "./use-speed";
import { Words } from "./words";

interface Props {
  fast: Fast;
  /** Which of the measured sizes is shown. */
  at: number;
  onAt: (at: number) => void;
  onClose: () => void;
  onAgain: () => void;
}

const FALLBACK = [4, 8, 16, 32, 64, 128, 256, 512];

/** A colour for each way, yours first. */
const WAYS = ["bg-mark-strong", "bg-(--app-step-1)", "bg-(--app-step-2)"];

const Panel = ({ onClose, children }: { onClose: () => void; children: ReactNode }) => (
  <section aria-label="How fast it is" className="my-3 mr-4 ml-0.5 max-w-[760px] overflow-hidden rounded-pop bg-pop font-sans text-body whitespace-normal shadow-float">
    <header className="flex items-center gap-2 border-b border-line bg-note py-1.5 pr-2 pl-4">
      <TimerIcon size={16} className="text-mark-strong" />
      <h3 className="flex-1 font-semibold">How fast it is</h3>
      <CloseButton onClick={onClose} />
    </header>
    <div className="grid gap-4 px-4 pt-3.5 pb-4">{children}</div>
  </section>
);

/** How fast the code is, under the code. The bars beside the lines belong to the same slider. */
export function SpeedPanel({ fast, at, onAt, onClose, onAgain }: Props) {
  const { speed, error, runs } = fast;
  const [plain, setPlain] = useState(3);

  if (!speed) {
    return (
      <Panel onClose={onClose}>
        {error ? <p role="alert" className="text-bad">{error}</p> : <Thinking label="Working out how fast it is" />}
        {error && <NoteAction className="justify-self-start" onClick={onAgain}>Try again</NoteAction>}
      </Panel>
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
    <Panel onClose={onClose}>
      <p className={cx("text-title font-semibold text-pretty", speed.fastest && "text-ok")}><Words>{speed.says || `Your code takes ${speed.time} time.`}</Words></p>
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
              <span className="flex items-center gap-2 font-semibold">
                <i aria-hidden className={cx("size-2.5 rounded-full", WAYS[k])} />
                <span><Words>{w.name}</Words></span>
              </span>
              <span className="text-mute tabular-nums">
                {w.steps !== null && `${k === 0 && measured ? "" : "about "}${about(w.steps)} ${w.steps === 1 ? "step" : "steps"}, `}
                {w.time} time{w.space && `, ${w.space} memory`}
              </span>
            </div>
            {w.steps !== null && <span aria-hidden className={cx("h-2.5 rounded-[4px] transition-[width] duration-200", WAYS[k])} style={{ width: `${Math.max(0.6, (w.steps / most) * 100)}%` }} />}
            <p className="max-w-[66ch] text-pretty text-soft"><Words>{w.say}</Words></p>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
