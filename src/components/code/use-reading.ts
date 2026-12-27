"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { store, useApp } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { runsHere, traceHere } from "@/lib/run";
import type { Trace } from "@/lib/run/moments";
import { readDrawing, readSteps, readWhy, type Step, type Wrong } from "@/lib/teach/answers";
import { follow, onlyThese, runsOf } from "@/lib/teach/follow";
import { sameMeaning } from "@/lib/teach/meaning";
import { digest } from "@/lib/teach/progress";
import type { Case, Problem } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

export interface Read {
  steps: Step[];
  /** The code as it was read, and when. */
  code: string;
  at: number;
  /** What it did when it ran, for the pictures. Null when it can't run here. */
  trace: Trace | null;
  input: Case;
}
interface Why {
  code: string;
  input: string;
  wrong: Wrong;
}
interface Doing {
  busy: boolean;
  error: string;
  /** The code it is about. */
  code: string;
}
const IDLE: Doing = { busy: false, error: "", code: "" };
/** Going back to code that was read before costs nothing. */
const REMEMBER = 8;

const NOT_RUN = 'It couldn\'t be run here. Work the values out yourself from this input, and write them out instead of using "=".';

/** What the AI knows about your code. It is carried over as the code changes, and only what is really new is read. */
export function useReading(problem: Problem, lang: string, code: string, starter: string) {
  const { slug } = problem;
  const { status } = useApp();
  /** Newest first. */
  const [reads, setReads] = useState<Read[]>([]);
  const [whys, setWhys] = useState<Why[]>([]);
  const [doing, setDoing] = useState(IDLE);
  const [asking, setAsking] = useState(IDLE);
  /** The steps whose picture is on its way, or couldn't be made. */
  const [drawing, setDrawing] = useState<Record<string, "busy" | "failed">>({});
  const stop = useRef<AbortController | null>(null);

  const watch = useCallback(
    async (text: string, input: Case): Promise<Trace | null> => (runsHere(problem, "javascript") && lang === "javascript" ? ((await traceHere(problem, text, [input])).cases[0] ?? null) : null),
    [problem, lang],
  );

  useEffect(() => {
    const control = new AbortController();
    stop.current = control;
    void (async () => {
      const [read, why] = await Promise.all([store.taught(slug, "read", lang), store.taught(slug, "why", lang)]);
      try {
        if (read) {
          const { steps, answer, input } = JSON.parse(read.answer) as { steps?: Step[]; answer?: string; input: Case };
          // Versions before 0.22 kept the answer itself.
          const known = steps ?? readSteps(answer ?? "", read.code.split("\n").length);
          const trace = await watch(read.code, input);
          if (!control.signal.aborted) setReads((all) => [...all, { steps: known, code: read.code, at: read.at, trace, input }]);
        }
        if (why && !control.signal.aborted) setWhys((all) => [...all, JSON.parse(why.answer) as Why]);
      } catch {
        // From a version that kept it another way. It is asked for again when it is needed.
      }
    })();
    return () => control.abort();
  }, [slug, lang, watch]);

  /** The reading that knows the most about this code. */
  const best = useMemo(() => {
    const all = reads.map((read) => ({ read, now: follow(read.steps, read.code, code, lang, starter) }));
    return all.reduce<(typeof all)[number] | null>((a, b) => (a && a.now.need.length <= b.now.need.length ? a : b), null);
  }, [reads, code, lang, starter]);
  const first = useMemo(() => follow([], starter, code, lang, starter), [code, lang, starter]);
  /** Nothing of it holds any more, so it is like code that was never read. */
  const lost = !best || (best.now.steps.length === 0 && best.now.need.length > 0);
  const need = lost ? first.need : best.now.need;

  const keep = useCallback(
    (read: Read) => {
      setReads((all) => [read, ...all].slice(0, REMEMBER));
      return store.saveTaught({ slug, kind: "read", lang, code: read.code, answer: JSON.stringify({ steps: read.steps, input: read.input }), at: read.at });
    },
    [slug, lang],
  );

  /** Reads what is new. If the code changes in the meantime, the answer is carried over like any other. */
  const start = useCallback(
    async (context: CodeContext, failing: Case | null) => {
      const signal = stop.current?.signal;
      if (!status?.ai || !need.length || !signal || doing.busy || context.code !== code) return;
      const known = lost ? null : best;
      setDoing({ busy: true, error: "", code });
      try {
        const lines = code.split("\n").length;
        const about = known ? onlyThese(known.now) : "";
        const { value } = await askFor({ ...context, verdict: "", kind: "read", about }, (text) => readSteps(text, lines, known?.now.steps), { signal });
        const input = failing ?? known?.read.input ?? problem.cases[0] ?? { input: "", expected: null };
        const trace = await watch(code, input);
        if (signal.aborted) return;
        setDoing(IDLE);
        await keep({ steps: value, code, at: Date.now(), trace, input });
      } catch (error) {
        if (!signal.aborted) setDoing({ busy: false, error: messageOf(error), code });
      }
    },
    [status, need, doing, code, lost, best, problem, watch, keep],
  );

  /** Works out why the code failed. The same failure is only looked at once, unless you ask `again`. */
  const explain = useCallback(
    async (context: CodeContext, failing: Case | null, again = false) => {
      const signal = stop.current?.signal;
      const input = failing?.input ?? "";
      if (!status?.ai || !signal) return;
      if (!again && whys.some((w) => w.input === input && sameMeaning(w.code, context.code, lang))) return;
      setAsking({ busy: true, error: "", code: context.code });
      try {
        const trace = failing && (await watch(context.code, failing));
        const about = trace ? `Input:\n${input}\n\n${digest(trace)}` : "";
        const { value } = await askFor({ ...context, kind: "why", about }, (text) => readWhy(text, context.code.split("\n").length), { signal });
        if (signal.aborted) return;
        const why = { code: context.code, input, wrong: value };
        setWhys((all) => [why, ...all].slice(0, REMEMBER));
        setAsking(IDLE);
        await store.saveTaught({ slug, kind: "why", lang, code: context.code, answer: JSON.stringify(why), at: Date.now() });
      } catch (error) {
        if (!signal.aborted) setAsking({ busy: false, error: messageOf(error), code: context.code });
      }
    },
    [status, whys, slug, lang, watch],
  );

  /** Draws one step, the first time it is opened. */
  const draw = useCallback(
    async (context: CodeContext, id: string) => {
      const signal = stop.current?.signal;
      const read = reads.find((r) => r === best?.read);
      const step = read?.steps.find((s) => s.id === id);
      if (!status?.ai || !signal || !read || !step || step.picture || drawing[id] === "busy") return;
      setDrawing((all) => ({ ...all, [id]: "busy" }));
      try {
        const about = `${step.name}, lines ${runsOf(step.lines)}. ${step.does}\n\nInput:\n${read.input.input}\n\n${read.trace ? digest(read.trace) : NOT_RUN}`;
        const { value: picture } = await askFor({ ...context, code: read.code, verdict: "", kind: "draw", about }, readDrawing, { signal });
        if (signal.aborted) return;
        const drawn = (r: Read): Read => ({ ...r, steps: r.steps.map((s) => (s.id === id ? { ...s, picture } : s)) });
        // The code may have been read again since, with this step still in it.
        setReads((all) => all.map(drawn));
        setDrawing((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)));
        const kept = await store.taught(slug, "read", lang);
        if (kept) {
          const now = JSON.parse(kept.answer) as Read;
          if (now.steps) await store.saveTaught({ ...kept, answer: JSON.stringify(drawn(now)) });
        }
      } catch {
        if (!signal.aborted) setDrawing((all) => ({ ...all, [id]: "failed" }));
      }
    },
    [status, reads, best, drawing, slug, lang],
  );

  /** The mistake in this code, as soon as it is known. */
  const wrongIn = useCallback((text: string): Wrong | null => {
    const why = whys.find((w) => w.code === text) ?? whys.find((w) => sameMeaning(w.code, text, lang));
    if (!why || why.code === text) return why?.wrong ?? null;
    return { ...why.wrong, line: follow([], why.code, text, lang, "").at.get(why.wrong.line) ?? why.wrong.line };
  }, [whys, lang]);

  return {
    read: lost ? null : best.read,
    now: lost ? null : best.now,
    need,
    /** Lines that aren't read yet, by line number. */
    changed: lost ? [] : best.now.changed,
    start,
    explain,
    draw,
    drawing,
    wrongIn,
    why: asking,
    ...doing,
  };
}
export type ReadingState = ReturnType<typeof useReading>;
