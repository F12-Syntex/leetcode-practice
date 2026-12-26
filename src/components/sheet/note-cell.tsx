"use client";

import { useState } from "react";
import type { Row } from "@/lib/library";

interface NoteCellProps {
  row: Row;
  editing: boolean;
  onSave: (body: string) => void;
  onDone: () => void;
}

/** A one-line note, edited in place. Longer ones open beside the code, where their line breaks are safe. */
export function NoteCell({ row, editing, onSave, onDone }: NoteCellProps) {
  const [text, setText] = useState(row.note);

  if (!editing) {
    return row.note ? (
      <span className="block cursor-text truncate">{row.note.replace(/\s*\n\s*/g, " ")}</span>
    ) : (
      <span className="block cursor-text text-mute opacity-0 group-hover/row:opacity-100">Add a note</span>
    );
  }

  const save = () => {
    if (text !== row.note) onSave(text);
    onDone();
  };
  return (
    <input
      autoFocus
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter") save();
        if (e.key === "Escape") onDone();
        e.stopPropagation();
      }}
      aria-label={`Note for ${row.title}`}
      className="block h-[calc(var(--spacing-row)-1px)] w-full bg-transparent outline-none"
    />
  );
}
