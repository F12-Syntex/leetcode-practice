"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { store, useApp } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { runsHere, traceHere } from "@/lib/run";
import type { Trace } from "@/lib/run/moments";
import { readReading, readWrongEarly, Unusable, type Reading, type Wrong } from "@/lib/teach/answers";
import { changedLines, movedLines, sameCode } from "@/lib/teach/lines";
import { digest } from "@/lib/teach/progress";
import type { Case, Problem } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

export interface Read {
  reading: Reading;
  /** The code as it was read, and when. */
  code: string;
  at: number;
  /** What it did when it ran, for the pictures. Null when it can't run here. */
  trace: Trace | null;
  input: string;
}

interface Doing {
  busy: boolean;
  error: string;
}
/** What is known about the code before it is read. */
export type Outcome = "works" | "failed" | "unknown";
const IDLE: Doing = { busy: false, error: "" };

/** What the AI knows about your code: which version it read, and what it said about each step. */
export function useReading(problem: Problem, lang: string, code: string) {
  const { slug } = problem;
  const { status } = useApp();
  const [read, setRead] = useState<Read | null>(null);
  const [doing, setDoing] = useState(IDLE);
  /** The mistake, which arrives before the steps do. */
  const [early, setEarly] = useState<{ code: string; wrong: Wrong } | null>(null);
  const stop = useRef<AbortController | null>(null);

  const watch = useCallback(
    async (text: string, input: Case): Promise<Trace | null> => (runsHere(problem, "javascript") && lang === "javascript" ? ((await traceHere(problem, text, [input])).cases[0] ?? null) : null),
    [problem, lang],
  );

  // What was read last time is still there, as long as the code is.
  const [first] = useState(code);
  useEffect(() => {
    let live = true;
    void (async () => {
      const kept = await store.taught(slug, "read", lang);
      if (!kept || !sameCode(kept.code, first)) return;
      try {
        const { answer, input, works } = JSON.parse(kept.answer) as { answer: string; input: Case; works: boolean };
        const reading = readReading(answer, kept.code.split("\n").length);
        const trace = await watch(kept.code, input);
        if (live) setRead((now) => now ?? { reading: works ? { ...reading, wrong: null } : reading, code: kept.code, at: kept.at, trace, input: input.input });
      } catch {
        // An answer from an older version. It is asked for again when it is needed.
      }
    })();
    return () => {
      live = false;
    };
  }, [slug, lang, first, watch]);

  useEffect(() => () => stop.current?.abort(), []);

  /** Reads the code. `failing` is the input it went wrong on, which is the one worth watching. */
  const start = useCallback(
    async (context: CodeContext, failing: Case | null, outcome: Outcome) => {
      if (!status?.ai || !context.code.trim()) return;
      stop.current?.abort();
      const control = new AbortController();
      stop.current = control;
      const works = outcome === "works";
      setEarly(null);
      setDoing({ busy: true, error: "" });
      const input = failing ?? problem.cases[0] ?? { input: "", expected: null };
      try {
        const trace = await watch(context.code, input);
        const about = trace ? `Input:\n${input.input}\n\n${digest(trace)}` : `It couldn't be run here. Write out the values in the pictures yourself, from this input, instead of using "=".\n\nInput:\n${input.input}`;
        const lines = context.code.split("\n").length;
        let found = false;
        let asked = false;
        const read = (text: string) => {
          const reading = readReading(text, lines);
          // Asked for once more. After that the steps are still worth having.
          if (outcome === "failed" && !reading.wrong && !asked) {
            asked = true;
            throw new Unusable("The code failed, so \"wrong\" has to say why, with \"line\" and \"ask\".");
          }
          return reading;
        };
        const { value, answer } = await askFor({ ...context, kind: "read", about }, read, {
          signal: control.signal,
          onText: (text) => {
            if (works || found) return;
            const wrong = readWrongEarly(text, lines);
            if (!wrong || control.signal.aborted) return;
            found = true;
            setEarly({ code: context.code, wrong });
          },
        });
        const at = Date.now();
        if (control.signal.aborted) return;
        setRead({ reading: works ? { ...value, wrong: null } : value, code: context.code, at, trace, input: input.input });
        setDoing(IDLE);
        await store.saveTaught({ slug, kind: "read", lang, code: context.code, answer: JSON.stringify({ answer, input, works }), at });
      } catch (error) {
        if (!control.signal.aborted) setDoing({ busy: false, error: messageOf(error) });
      }
    },
    [status, problem, slug, lang, watch],
  );

  const changed = useMemo(() => (read && read.code !== code ? changedLines(read.code, code) : []), [read, code]);
  /** Where the lines that were read are now, by their old numbers. Null while nothing changed. */
  const moved = useMemo(() => (read && read.code !== code ? movedLines(read.code, code) : null), [read, code]);
  const stale = read !== null && !sameCode(read.code, code);
  /** The mistake in this code, as soon as it is known. */
  const wrongIn = useCallback((text: string): Wrong | null => (early?.code === text ? early.wrong : read && sameCode(read.code, text) ? read.reading.wrong : null), [early, read]);
  const readAll = (text: string) => read !== null && sameCode(read.code, text);
  return { read, wrongIn, readAll, changed, moved, stale, start, ...doing };
}
export type ReadingState = ReturnType<typeof useReading>;
