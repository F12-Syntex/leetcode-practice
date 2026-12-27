"use client";

import { useCallback, useRef, useState } from "react";
import { store } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { failedTries } from "@/lib/auto-note";
import { askAi } from "./ask-ai";

export type AutoNote =
  | { state: "idle" }
  | { state: "writing" }
  /** You changed the last one, so it was left alone. */
  | { state: "kept" }
  | { state: "done"; before: string }
  | { state: "failed"; error: string };

/** Writes the note for a problem. It finishes even when you've gone on to the next one. */
export function useAutoNote(slug: string) {
  const [note, setNote] = useState<AutoNote>({ state: "idle" });
  const latest = useRef(0);

  const write = useCallback(
    async (context: CodeContext) => {
      const turn = ++latest.current;
      const say = (n: AutoNote) => turn === latest.current && setNote(n);
      say({ state: "writing" });
      try {
        const about = failedTries(await store.attempts(slug));
        const text = (await askAi({ ...context, kind: "note", about, redo: "" }, () => {}, new AbortController().signal)).trim();
        if (turn !== latest.current) return;
        const before = await store.saveWrittenNote(slug, text, Date.now());
        say(before === null ? { state: "kept" } : { state: "done", before });
      } catch (error) {
        say({ state: "failed", error: error instanceof Error ? error.message : "Something went wrong." });
      }
    },
    [slug],
  );

  const undo = useCallback(
    async (before: string) => {
      await store.saveNote(slug, before, Date.now());
      setNote({ state: "idle" });
    },
    [slug],
  );

  /** A new submit starts without the last one's message. */
  const clear = useCallback(() => setNote((n) => (n.state === "writing" ? n : { state: "idle" })), []);

  return { note, write, undo, clear };
}
