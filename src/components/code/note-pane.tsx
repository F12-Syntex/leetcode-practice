"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { store } from "@/components/shell/app-state";
import { NoteAction } from "./note-box";
import type { AutoNote } from "./use-auto-note";

interface Props {
  slug: string;
  title: string;
  auto: AutoNote;
  /** Null when there is nothing to write about yet, or nobody to write it. */
  onWrite: (() => void) | null;
}

/** The note for a problem, and nothing else. Saves as you type. */
export function NotePane({ slug, title, auto, onWrite }: Props) {
  const saved = useLiveQuery(() => store.note(slug), [slug]);
  /** What is being typed. Null follows the saved note, which can also change in the sheet. */
  const [text, setText] = useState<string | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());

  const writing = auto.state === "writing";

  return (
    <>
      <textarea
        value={text ?? saved ?? ""}
        disabled={saved === undefined}
        readOnly={writing}
        onBlur={() => void saving.current.then(() => setText(null))}
        onChange={(e) => {
          setText(e.target.value);
          saving.current = store.saveNote(slug, e.target.value, Date.now());
        }}
        aria-label={`Note for ${title}`}
        placeholder="What do you want to remember next time?"
        className="min-h-0 w-full flex-1 resize-none bg-transparent leading-[1.6] outline-none"
      />
      {onWrite && saved !== undefined && (writing || !(text ?? saved).trim()) && (
        <div className="pt-3">
          <NoteAction onClick={onWrite} disabled={writing}>{writing ? "Writing your note" : "Write it for me"}</NoteAction>
          {auto.state === "failed" && <p role="alert" className="mt-2 text-bad">{auto.error}</p>}
        </div>
      )}
    </>
  );
}
