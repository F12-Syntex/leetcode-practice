"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRef, useState } from "react";
import { store } from "@/components/shell/app-state";

/** The note for a problem, and nothing else. Saves as you type. */
export function NotePane({ slug, title }: { slug: string; title: string }) {
  const saved = useLiveQuery(() => store.note(slug), [slug]);
  /** What is being typed. Null follows the saved note, which can also change in the sheet. */
  const [text, setText] = useState<string | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());

  return (
    <textarea
      value={text ?? saved ?? ""}
      disabled={saved === undefined}
      onBlur={() => void saving.current.then(() => setText(null))}
      onChange={(e) => {
        setText(e.target.value);
        saving.current = store.saveNote(slug, e.target.value, Date.now());
      }}
      aria-label={`Note for ${title}`}
      placeholder="What do you want to remember next time?"
      className="min-h-0 w-full flex-1 resize-none bg-transparent leading-[1.6] outline-none"
    />
  );
}
