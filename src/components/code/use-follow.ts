"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { EditorHandle } from "./editor";
import type { ReadingState } from "./use-reading";

/** A pause this long means a thought is finished. */
const PAUSE_MS = 4_000;
/** The least time between two readings, however often you pause. */
const APART_MS = 30_000;
const AFTER_ERROR_MS = 120_000;
/** Where new steps would move the code you are typing in, it waits for you to leave the editor, or for a longer pause. */
const AGAIN_MS = 2_000;
const LOOKS = 6;

/** Reads new code by itself once you pause. Gives the line that has to be finished first, or 0. */
export function useFollow(reading: ReadingState, on: boolean, code: string, editor: RefObject<EditorHandle | null>, read: () => void): number {
  const [broken, setBroken] = useState({ code: "", line: 0 });
  const [last, setLast] = useState(0);
  const latest = useRef(read);
  useEffect(() => {
    latest.current = read;
  });

  const { busy, error } = reading;
  const due = on && !busy && reading.need.length > 0 && !(error && reading.code === code);
  useEffect(() => {
    if (!due) return;
    let timer = 0;
    let looks = 0;
    const look = () => {
      const line = editor.current?.mistake() ?? 0;
      if (line) return setBroken({ code, line });
      if (document.hidden || (editor.current?.crowded() && ++looks < LOOKS)) return void (timer = window.setTimeout(look, AGAIN_MS));
      setLast(Date.now());
      latest.current();
    };
    timer = window.setTimeout(look, Math.max(PAUSE_MS, last + (error ? AFTER_ERROR_MS : APART_MS) - Date.now()));
    return () => clearTimeout(timer);
  }, [due, error, code, last, editor]);

  return broken.code === code ? broken.line : 0;
}
