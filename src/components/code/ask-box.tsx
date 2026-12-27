"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { cx } from "@/components/ui/cx";
import { useEscape } from "@/components/ui/use-escape";
import type { CodeContext } from "@/lib/ai/help";
import { readHow, type How } from "@/lib/teach/answers";
import { askFor, messageOf } from "./ask-ai";
import { CodeSample } from "./code-sample";
import { CloseButton, NoteAction, Thinking } from "./note-box";
import { Words } from "./words";

interface Props {
  langName: string;
  langSlug: string;
  context: () => CodeContext;
  onClose: () => void;
}

/** "How do I make a hash set?", asked and answered under the line you're on. It's about the language, not the solution. */
export function AskBox({ langName, langSlug, context, onClose }: Props) {
  const [question, setQuestion] = useState("");
  const [how, setHow] = useState<How | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const stop = useRef<AbortController | null>(null);

  useEffect(() => {
    // The box is put between the lines just after this, and only then can it take the focus.
    const frame = requestAnimationFrame(() => input.current?.focus({ preventScroll: true }));
    return () => {
      cancelAnimationFrame(frame);
      stop.current?.abort();
    };
  }, []);
  useEscape(true, onClose);

  const ask = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      const about = question.trim();
      if (!about) return;
      stop.current?.abort();
      const control = new AbortController();
      stop.current = control;
      setBusy(true);
      setError("");
      setHow(null);
      try {
        const { value } = await askFor({ ...context(), kind: "how", about }, readHow, { signal: control.signal });
        if (control.signal.aborted) return;
        setHow(value);
        // Ready for the next question.
        input.current?.select();
      } catch (error) {
        if (!control.signal.aborted) setError(messageOf(error));
      } finally {
        if (!control.signal.aborted) setBusy(false);
      }
    },
    [question, context],
  );

  return (
    <section aria-label="Ask how to do something" className="my-[5px] mr-4 ml-0.5 max-w-[640px] overflow-hidden rounded-pop bg-pop font-sans text-body leading-[1.5] whitespace-normal shadow-float">
      <form onSubmit={ask} className="flex items-center gap-1.5 py-1.5 pr-2 pl-4">
        <label htmlFor="ask-how" className="shrink-0 font-semibold">How do I</label>
        <input
          ref={input}
          id="ask-how"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          autoComplete="off"
          placeholder="make a hash set"
          className="h-8 min-w-0 flex-1 rounded-[7px] bg-transparent px-1.5 outline-none placeholder:text-mute focus-visible:shadow-none"
        />
        <span className="shrink-0 text-small text-mute max-sm:hidden">in {langName}</span>
        <NoteAction type="submit" disabled={!question.trim() || busy}>Ask</NoteAction>
        <CloseButton onClick={onClose} />
      </form>
      <div aria-live="polite" className={cx((busy || error || how) && "border-t border-line px-4 pt-3 pb-3.5")}>
        {busy && <Thinking label="Looking it up" />}
        {error && <p className="text-bad">{error}</p>}
        {how && (
          <div className="grid gap-2.5">
            <p className="text-pretty"><Words>{how.say}</Words></p>
            {how.code && <CodeSample code={how.code} langSlug={langSlug} />}
            {how.watch && <p className="text-pretty text-soft"><span className="font-medium text-warn">Watch out: </span><Words>{how.watch}</Words></p>}
          </div>
        )}
      </div>
    </section>
  );
}
