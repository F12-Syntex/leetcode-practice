"use client";

import { cx } from "@/components/ui/cx";
import { CheckIcon } from "@/components/ui/icons";
import type { Picture as Drawings } from "@/lib/teach/picture";
import { NoteAction } from "./note-box";
import { Picture } from "./picture";
import { Times } from "./times";

interface Props {
  name: string;
  text: string;
  bad: boolean;
  works: boolean;
  /** The code changed since it was read. */
  stale: boolean;
  open: boolean;
  drawings: Drawings;
  time: number;
  times: number;
  onTime: (time: number) => void;
  onToggle: () => void;
  onTell: (() => void) | null;
}

/** One step of your code in plain words. Opening it shows what its lines held. */
export function StepCard({ name, text, bad, works, stale, open, drawings, time, times, onTime, onToggle, onTell }: Props) {
  return (
    <section aria-label={name} className="relative max-w-[340px] bg-bg pb-0.5 pl-[18px] font-sans text-body leading-[1.45] whitespace-normal">
      <span aria-hidden className={cx("absolute top-1 bottom-1 left-0 w-[7px] rounded-l-[6px] border-[1.5px] border-r-0", bad ? "border-mark-strong" : "border-edge", !open && "max-h-[18px]")} />
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex items-center gap-2 text-left font-semibold">
        {name}
        {bad && <span className="rounded-full bg-mark px-2 text-small leading-5 font-medium text-mark-ink">look here</span>}
        {!bad && works && <CheckIcon size={14} aria-label="Works" />}
      </button>
      <p className={cx("text-pretty", bad && !stale ? "text-fg" : "text-mute")}>{text}</p>
      {open && !stale && (
        <div className="mt-2.5 grid gap-2">
          {drawings.length > 0 && <Picture drawings={drawings} />}
          {times > 1 && <Times label="Time round" at={time} of={times} onChange={onTime} />}
        </div>
      )}
      {bad && !stale && (!open || onTell) && (
        <div className="mt-2 flex gap-1.5">
          {!open && <NoteAction onClick={onToggle}>Show me</NoteAction>}
          {onTell && <NoteAction quiet={!open} onClick={onTell}>Tell me</NoteAction>}
        </div>
      )}
    </section>
  );
}
