"use client";

import { cx } from "@/components/ui/cx";
import type { Picture as Drawings } from "@/lib/teach/picture";
import { NoteAction, Thinking } from "./note-box";
import { Picture } from "./picture";
import { Times } from "./times";
import { Words } from "./words";

interface Props {
  number: number;
  /** Its own colour, which its lines have too. */
  color: number;
  name: string;
  /** Such as "Lines 5 to 6". */
  where: string;
  text: string;
  bad: boolean;
  open: boolean;
  /** Its picture is being made, or couldn't be. */
  drawing: "busy" | "failed" | null;
  drawings: Drawings;
  time: number;
  times: number;
  onTime: (time: number) => void;
  onToggle: () => void;
  onDraw: () => void;
  onTell: (() => void) | null;
}

/** One step of your code in plain words. Opening it shows what its lines held. */
export function StepCard({ number, color, name, where, text, bad, open, drawing, drawings, time, times, onTime, onToggle, onDraw, onTell }: Props) {
  return (
    <section data-step={color} aria-label={name} className="cm-card rounded-r-[10px] px-3 pt-1.5 pb-2 font-sans text-body leading-[1.45] whitespace-normal">
      <button type="button" aria-expanded={open} onClick={onToggle} className="flex w-full flex-wrap items-center gap-x-2 text-left">
        <span aria-hidden className="cm-number grid size-[18px] shrink-0 place-items-center rounded-full text-tiny font-semibold tabular-nums">{number}</span>
        <span className="font-semibold"><Words>{name}</Words></span>
        <span className="text-small text-mute tabular-nums">{where}</span>
        {bad && <span className="rounded-full bg-mark px-2 text-small leading-5 font-medium text-mark-ink">look here</span>}
      </button>
      <p className={cx("mt-0.5 pl-[26px] text-pretty", bad ? "text-fg" : "text-soft")}><Words>{text}</Words></p>
      {open && (drawing || drawings.length > 0 || times > 1) && (
        <div className="mt-2.5 grid gap-2 pl-[26px]">
          {drawings.length > 0 && <Picture drawings={drawings} />}
          {drawing === "busy" && <Thinking label="Drawing it" />}
          {drawing === "failed" && (
            <p className="text-soft">
              Couldn&apos;t draw it this time. <button type="button" onClick={onDraw} className="font-medium underline underline-offset-2">Try again</button>
            </p>
          )}
          {times > 1 && <Times label="Time round" at={time} of={times} onChange={onTime} />}
        </div>
      )}
      {bad && (!open || onTell) && (
        <div className="mt-2 flex gap-1.5 pl-[26px]">
          {!open && <NoteAction onClick={onToggle}>Show me</NoteAction>}
          {onTell && <NoteAction quiet={!open} onClick={onTell}>Tell me</NoteAction>}
        </div>
      )}
    </section>
  );
}
