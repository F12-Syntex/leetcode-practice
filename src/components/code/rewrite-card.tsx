"use client";

import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import type { Change, Standing } from "@/lib/teach/review";
import { CardBox } from "./card-box";
import { CloseButton, NoteAction } from "./note-box";
import { Words } from "./words";

interface Props {
  changes: Change[];
  standings: Standing[];
  at: number;
  onAt: (at: number) => void;
  onUse: () => void;
  onRun: () => void;
  onClose: () => void;
}

/** One change of the review, written into the code beside it. After the last one it says how it went. */
export function RewriteCard({ changes, standings, at, onAt, onUse, onRun, onClose }: Props) {
  const change = changes[at];
  const state = standings[at]?.state;
  const next = () => {
    const later = standings.findIndex((s, i) => i > at && s.state === "open");
    onAt(later < 0 ? changes.length : later);
  };
  const back = standings.findLastIndex((s, i) => i < at && s.state === "open");
  const used = standings.filter((s) => s.state === "done").length;
  return (
    <CardBox label="Rewriting your code" showing={`${at} ${state}`}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4 pt-2.5 pb-3.5">
        <div className="flex items-center gap-1.5">
          {changes.map((c, i) => (
            <span key={i} aria-hidden className={cx("h-1 w-5 rounded-full", i === at ? "bg-fg" : standings[i].state === "done" ? "bg-mark-strong" : "bg-edge")} />
          ))}
          <span className="ml-auto text-small text-mute tabular-nums">{change ? `${at + 1} of ${changes.length}` : ""}</span>
          <CloseButton onClick={onClose} className="-mr-2" />
        </div>
        {change ? (
          <>
            <div role="status">
              <h3 className="font-semibold text-pretty"><Words>{change.title}</Words></h3>
              <p className="mt-0.5 text-pretty text-soft"><Words>{change.why}</Words></p>
            </div>
            {!change.alone && standings.some((s, i) => i < at && s.state === "open") && <p className="text-pretty text-warn">This one only works together with the ones before it.</p>}
            {state === "lost" && <p className="text-pretty text-mute">You changed these lines yourself, so it can&apos;t be written in here.</p>}
            <div className="flex items-center gap-1.5">
              {state === "open" && <Button look="primary" onClick={onUse}>Use it</Button>}
              <Button onClick={next}>{state === "open" ? "Keep mine" : "Next"}</Button>
              {back >= 0 && <NoteAction quiet className="ml-auto" onClick={() => onAt(back)}>Back</NoteAction>}
            </div>
          </>
        ) : (
          <>
            <div role="status">
              <h3 className="font-semibold">{used ? "Your code is rewritten" : "You kept all of yours"}</h3>
              <p className="mt-0.5 text-pretty text-soft">{used ? `You used ${used === changes.length ? "every change" : `${used} of ${changes.length} changes`}. Run it to be sure that it still passes. Ctrl Z takes a change back.` : "The report keeps the changes, so you can come back to them."}</p>
            </div>
            <div className="flex items-center gap-1.5">
              {used > 0 && <Button look="primary" onClick={onRun}>Run it</Button>}
              <Button onClick={onClose}>Done</Button>
            </div>
          </>
        )}
      </div>
    </CardBox>
  );
}
