"use client";

import type { ComponentProps } from "react";
import { redo } from "@/lib/format";
import { reason, type Next } from "@/lib/refresh";
import type { Attempt } from "@/lib/types";
import type { NotePlace } from "./editor";
import { FailNote } from "./fail-note";
import { NoteAction, NoteBox, Thinking } from "./note-box";
import { ReviewPanel } from "./review-panel";
import { SpeedPanel } from "./speed-panel";
import type { AutoNote } from "./use-auto-note";
import type { CheckNote } from "./use-check";
import type { Reviewed } from "./use-review";
import type { Fast } from "./use-speed";

interface Props {
  check: CheckNote | null;
  /** The speed panel, which takes the note's place while it is open. */
  fast: Fast | null;
  size: number;
  onSize: (at: number) => void;
  /** The review of a solution that was accepted. */
  reviewed: Reviewed | null;
  now: number;
  onReview: (a: Attempt) => void;
  onCloseReview: () => void;
  onUse: (code: string) => void;
  onSpeed: () => void;
  onCloseSpeed: () => void;
  ai: boolean;
  /** Nothing is written yet, so the walkthrough is offered. */
  blank: boolean;
  autoNote: AutoNote;
  dueIn: number | null;
  next: Next | null;
  onWalk: () => void;
  onReadNote: () => void;
  onUndoNote: (before: string) => void;
  onNext: () => void;
  onClose: () => void;
  fail: Omit<ComponentProps<typeof FailNote>, "note" | "onClose">;
}

const Pre = ({ children }: { children: string }) => <pre className="mt-1 max-h-44 overflow-auto font-mono text-small whitespace-pre-wrap">{children}</pre>;

export function notePlace(check: CheckNote | null, fast: Fast | null, reviewing: boolean, blank: boolean): NotePlace | null {
  if (fast) return { line: "end", bad: false };
  if (check?.kind === "failed") return { line: check.line ?? "end", bad: check.line !== null };
  return check || reviewing || blank ? { line: "end", bad: false } : null;
}

/** The one note in the editor: what a check found, how fast the code is, or where to start. */
export function EditorNote(p: Props) {
  const { check, fast } = p;
  if (fast) return <SpeedPanel fast={fast} at={p.size} onAt={p.onSize} onClose={p.onCloseSpeed} onAgain={p.onSpeed} />;

  const { reviewed } = p;
  const review = reviewed && <ReviewPanel reviewed={reviewed} now={p.now} onClose={p.onCloseReview} onAgain={() => p.onReview(reviewed.attempt)} onUse={p.onUse} />;
  if (!check) {
    if (review) return review;
    if (!p.blank) return null;
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 pl-1 font-sans text-body whitespace-normal text-mute">
        <span>Start typing, or learn it one part at a time.</span>
        <NoteAction className="text-fg" onClick={p.onWalk}>Walk me through it</NoteAction>
      </div>
    );
  }

  if (check.kind === "failed") return <FailNote key={check.code} note={check} {...p.fail} onClose={p.onClose} />;

  if (check.kind === "stopped") {
    return (
      <NoteBox title={check.title} tone="warn" onClose={p.onClose}>
        {check.detail && <Pre>{check.detail}</Pre>}
      </NoteBox>
    );
  }

  if (check.kind === "waiting") {
    return (
      <NoteBox title="LeetCode is still checking it." tone="warn" onClose={p.onClose}>
        <p>The try is saved. Press Sync on the Tries screen later to collect the verdict.</p>
      </NoteBox>
    );
  }

  const { attempt } = check;
  const speed = [attempt.runtime, attempt.memory].filter(Boolean).join(" and ");
  return (
    <>
    <NoteBox
      title={attempt.checkedBy === "leetcode" ? "Accepted by LeetCode." : "It passes the examples."}
      tone="good"
      onClose={p.onClose}
      actions={
        <>
          {p.ai && !reviewed && <NoteAction onClick={() => p.onReview(attempt)}>Review my solution</NoteAction>}
          {p.ai && <NoteAction onClick={p.onSpeed}>See how fast it is</NoteAction>}
          {p.next && <NoteAction onClick={p.onNext}>Next: {p.next.title}</NoteAction>}
        </>
      }
    >
      <p>
        {speed && `It took ${speed}. `}
        {p.dueIn !== null && p.dueIn > 0 && `Do it again ${redo(p.dueIn).toLowerCase()}.`}
      </p>
      {p.next && p.next.why !== "new" && <p>Next is {p.next.title}. {reason(p.next)}</p>}
      <NoteStatus note={p.autoNote} onRead={p.onReadNote} onUndo={p.onUndoNote} />
      {attempt.unsent && <p className="text-mute">Saved here only. {attempt.unsent.replace(/\.?$/, ".")}</p>}
    </NoteBox>
    {review}
    </>
  );
}

/** How the note that writes itself is doing. */
function NoteStatus({ note, onRead, onUndo }: { note: AutoNote; onRead: () => void; onUndo: (before: string) => void }) {
  if (note.state === "idle") return null;
  if (note.state === "writing") return <Thinking label="Writing your note" />;
  if (note.state === "failed") return <p className="text-mute">Your note wasn&apos;t written. {note.error}</p>;
  if (note.state === "kept") return <p className="text-mute">You changed the note from last time, so it stays as it is.</p>;
  return (
    <p>
      Your note is written.{" "}
      <TextButton onClick={onRead}>Read it</TextButton> or <TextButton onClick={() => onUndo(note.before)}>undo</TextButton>.
    </p>
  );
}

const TextButton = (props: { onClick: () => void; children: string }) => <button type="button" className="font-medium text-accent hover:underline" {...props} />;
