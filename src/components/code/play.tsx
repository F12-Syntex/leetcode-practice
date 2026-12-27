"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { store, useApp } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { describeInput } from "@/lib/run/cases";
import { readPlay, type Play } from "@/lib/teach/answers";
import { draw } from "@/lib/teach/picture";
import type { Problem } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";
import { NoteAction, Thinking } from "./note-box";
import { Picture } from "./picture";

/** Pictures for the problem text. Made once, then kept. */
export function usePlay(problem: Problem, context: () => CodeContext) {
  const { slug, source } = problem;
  const { status } = useApp();
  const [play, setPlay] = useState<Play | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const stop = useRef<AbortController | null>(null);

  useEffect(() => {
    let live = true;
    void store.taught(slug, "play", "").then((kept) => {
      // The full text from LeetCode has other words in it than the short one.
      if (!kept || !live || kept.code !== source) return;
      try {
        setPlay(readPlay(kept.answer));
      } catch {
        // From an older version. The button makes a new one.
      }
    });
    return () => {
      live = false;
      stop.current?.abort();
    };
  }, [slug, source]);

  const make = useCallback(async () => {
    const control = new AbortController();
    stop.current = control;
    setBusy(true);
    setError("");
    try {
      const about = problem.cases.map((c) => `${describeInput(c.input, problem.signature)}\nanswer: ${c.expected ?? "not given"}`).join("\n\n");
      const { value, answer } = await askFor({ ...context(), kind: "play", about }, readPlay, { signal: control.signal });
      if (!control.signal.aborted) setPlay(value);
      await store.saveTaught({ slug, kind: "play", lang: "", code: source, answer, at: Date.now() });
    } catch (e) {
      if (!control.signal.aborted) setError(messageOf(e));
    } finally {
      if (!control.signal.aborted) setBusy(false);
    }
  }, [slug, source, problem, context]);

  return { play, busy, error, make: status?.ai ? make : null };
}
export type PlayState = ReturnType<typeof usePlay>;

/** Under the problem text: the picture for the words that were tapped, and a puzzle to see if you understood. */
export function PlayBox({ state, phrase }: { state: PlayState; phrase: number | null }) {
  const { play, busy, error, make } = state;
  if (!play) {
    if (!make) return null;
    return (
      <div className="mt-3.5">
        {busy ? <Thinking label="Drawing this problem" /> : <NoteAction onClick={() => void make()}>{error ? "Try again" : "Show it in pictures"}</NoteAction>}
        {error && <p role="alert" className="mt-2 text-bad">{error}</p>}
      </div>
    );
  }
  const open = phrase === null ? null : play.phrases[phrase];
  return (
    <div className="mt-4 grid gap-5">
      {open && (
        <div aria-live="polite" className="grid gap-2.5">
          <p className="text-pretty">{open.say}</p>
          <Picture drawings={draw(open.picture)} />
        </div>
      )}
      {play.puzzle && <Puzzle puzzle={play.puzzle} />}
    </div>
  );
}

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

function Puzzle({ puzzle }: { puzzle: NonNullable<Play["puzzle"]> }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const drawings = draw(puzzle.picture);
  if (!drawings.length) return null;
  const right = puzzle.answers.some((a) => same(a, picked));
  const tap = (id: string) => {
    setChecked(false);
    setPicked(picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id]);
  };
  return (
    <section aria-label="Try it" className="grid justify-items-start gap-2.5">
      <h2 className="font-semibold text-pretty">{puzzle.ask}</h2>
      <Picture drawings={drawings} taps={{ picked, onTap: tap }} />
      <div aria-live="polite">{checked && <p className="text-pretty">{right ? `Yes. ${puzzle.why}` : `Not quite. ${puzzle.nudge}`}</p>}</div>
      <div className="flex gap-1.5">
        {!(checked && right) && <NoteAction disabled={!picked.length} onClick={() => setChecked(true)}>Check</NoteAction>}
        {picked.length > 0 && <NoteAction quiet onClick={() => { setPicked([]); setChecked(false); }}>Clear</NoteAction>}
      </div>
    </section>
  );
}
