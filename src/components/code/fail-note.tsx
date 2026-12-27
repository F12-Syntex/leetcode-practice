"use client";

import { useState } from "react";
import { NoteAction, NoteBox, Thinking } from "./note-box";
import type { CheckNote } from "./use-check";
import type { ReadingState } from "./use-reading";
import { Words } from "./words";

interface Props {
  note: CheckNote & { kind: "failed" };
  /** The code isn't the code that was checked any more. */
  changed: boolean;
  /** Null without AI. */
  reading: ReadingState | null;
  onHelp: () => void;
  onRead: () => void;
  onRun: () => void;
  onClose: () => void;
}

/** Why your code failed: what happened, then one question, and the explanation when you want it. */
export function FailNote({ note, changed, reading, onHelp, onRead, onRun, onClose }: Props) {
  const [told, setTold] = useState(false);
  const wrong = reading?.wrongIn(note.code) ?? null;
  const tell = () => {
    setTold(true);
    onHelp();
  };
  return (
    <NoteBox
      title={note.title}
      tone="bad"
      onClose={onClose}
      actions={
        (changed || (wrong?.tell && !told)) && (
          <>
            {wrong?.tell && !told && <NoteAction onClick={tell}>Explain it to me</NoteAction>}
            {changed && <NoteAction onClick={onRun}>Run it again</NoteAction>}
          </>
        )
      }
    >
      <div className="grid gap-2 pt-1">
        {note.error && <pre className="max-h-44 overflow-auto font-code text-small whitespace-pre-wrap text-bad">{note.error}</pre>}
        {note.means && <p className="text-pretty"><Words>{note.means}</Words></p>}
        {note.input && <p className="wrap-anywhere"><span className="text-soft">The input was </span><code className="font-code text-small">{note.input}</code></p>}
        {wrong ? (
          <>
            {/* The error has already said it. */}
            {!note.means && wrong.happened && <p className="text-pretty"><Words>{wrong.happened}</Words></p>}
            {told ? (
              <>
                <p className="text-pretty"><Words>{wrong.tell}</Words></p>
                {wrong.more && <p className="text-pretty text-soft">There is something else to fix after this. Do this one first, then run it again.</p>}
              </>
            ) : (
              <p className="font-semibold text-pretty">
                {wrong.line !== note.line && !/\bline \d/i.test(wrong.ask) && `Look at line ${wrong.line}. `}
                <Words>{wrong.ask}</Words>
              </p>
            )}
          </>
        ) : reading?.busy ? (
          <Thinking label="Working out why" />
        ) : reading?.error ? (
          <p>
            {reading.error} <button type="button" onClick={onRead} className="font-medium underline underline-offset-2">Try again</button>
          </p>
        ) : reading?.readAll(note.code) ? (
          <p>
            Couldn&apos;t work out why this time. <button type="button" onClick={onRead} className="font-medium underline underline-offset-2">Try again</button>
          </p>
        ) : null}
        {changed && <p className="text-soft">This is about your last run. You&apos;ve changed the code since.</p>}
      </div>
    </NoteBox>
  );
}
