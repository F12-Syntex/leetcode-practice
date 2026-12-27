"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { store, useApp } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { runsHere, traceHere } from "@/lib/run";
import type { Trace } from "@/lib/run/moments";
import { describeInput } from "@/lib/run/cases";
import { readLesson, readVerdict, Unusable, type Lesson, type Verdict } from "@/lib/teach/answers";
import { goalsOf, partsDone, type Goals } from "@/lib/teach/progress";
import type { Problem } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

export interface Taught {
  lesson: Lesson;
  /** The finished solution running, which the pictures are taken from. Null when it can't run here. */
  trace: Trace | null;
  input: string;
  /** What your code is held against as you type. Null when it can't run here. */
  goals: Goals | null;
}

/** Turns away a lesson whose code doesn't work, by running all of it on the examples. */
async function prepare(problem: Problem, lang: string, lesson: Lesson): Promise<Taught> {
  const first = problem.cases[0]?.input ?? "";
  if (!runsHere(problem, "javascript")) return { lesson, trace: null, input: first, goals: null };
  const js = lang === "javascript";
  const full = js ? lesson.parts.at(-1)!.code : lesson.run;
  if (!full) throw new Unusable(`"run" was empty. The code isn't in JavaScript, so it is needed for the pictures.`);

  const { result } = await traceHere(problem, full);
  const wrong = result.cases.findIndex((c) => c.ok === false);
  if (result.error) throw new Unusable(`The finished code stopped with "${result.error}".`);
  if (wrong >= 0) throw new Unusable(`The finished code gives ${result.cases[wrong].got} for ${describeInput(problem.cases[wrong].input, problem.signature)}, and it should give ${result.cases[wrong].expected}.`);

  let goals: Goals | null = null;
  if (js) {
    const runs = await Promise.all(lesson.parts.map((p) => traceHere(problem, p.code)));
    const crashed = runs.findIndex((r) => r.result.error);
    if (crashed >= 0) throw new Unusable(`The code after part ${crashed + 1} stopped with "${runs[crashed].result.error}".`);
    goals = goalsOf(lesson, runs);
  }
  const own = lesson.input ? await traceHere(problem, full, [{ input: lesson.input, expected: null }]) : null;
  if (own && !own.result.error) return { lesson, trace: own.cases[0], input: lesson.input, goals };
  return { lesson, trace: (await traceHere(problem, full, problem.cases.slice(0, 1))).cases[0], input: first, goals };
}

const PAUSE_MS = 450;

/** The walkthrough for a problem: written once by the AI, then kept, and checked against your code as you type. */
export function useLesson(problem: Problem, lang: string, code: string, open: boolean) {
  const { slug } = problem;
  const { status } = useApp();
  const [taught, setTaught] = useState<Taught | null>(null);
  const [written, setWritten] = useState(0);
  const [error, setError] = useState("");
  const [mine, setMine] = useState<{ code: string; done: number; error: string; passes: boolean } | null>(null);
  const [verdict, setVerdict] = useState<(Verdict & { code: string }) | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const stop = useRef<AbortController | null>(null);

  useEffect(() => () => stop.current?.abort(), []);

  const start = useCallback(
    async (context: CodeContext, starter: string) => {
      setError("");
      setWritten(0);
      const kept = await store.taught(slug, "lesson", lang);
      if (kept) {
        try {
          return setTaught(await prepare(problem, lang, readLesson(kept.answer)));
        } catch {
          // Made by an older version, or the examples changed. A new one is written.
        }
      }
      if (!status?.ai) return;
      stop.current?.abort();
      const control = new AbortController();
      stop.current = control;
      const examples = problem.cases.map((c) => `${c.input}\nanswer: ${c.expected ?? "not given"}`).join("\n\n");
      const about = `<start>\n${starter}\n</start>\n\nExamples, with one JSON value on each line:\n${examples}`;
      try {
        const { value, answer } = await askFor({ ...context, kind: "lesson", about }, (text) => prepare(problem, lang, readLesson(text)), {
          signal: control.signal,
          onText: (text) => setWritten(text.match(/"ask"\s*:/g)?.length ?? 0),
        });
        if (control.signal.aborted) return;
        setTaught(value);
        await store.saveTaught({ slug, kind: "lesson", lang, code: "", answer, at: Date.now() });
      } catch (e) {
        if (!control.signal.aborted) setError(messageOf(e));
      }
    },
    [slug, lang, problem, status],
  );

  const goals = taught?.goals ?? null;
  useEffect(() => {
    if (!open || !goals) return;
    let live = true;
    const timer = setTimeout(async () => {
      const did = await traceHere(problem, code);
      if (live) setMine({ code, done: partsDone(goals, did), error: did.result.error ?? "", passes: did.result.ok });
    }, PAUSE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, goals, problem, code]);

  /** Has the AI read the code, for work that running it can't judge. */
  const check = useCallback(
    async (context: CodeContext) => {
      if (!taught) return;
      setChecking(true);
      setCheckError("");
      const control = new AbortController();
      stop.current = control;
      const { parts } = taught.lesson;
      const about = parts.map((p, i) => `Part ${i + 1}: ${p.name}\n${p.write}\n${p.code}`).join("\n\n");
      try {
        const { value } = await askFor({ ...context, kind: "check", about }, (text) => readVerdict(text, parts.length), { signal: control.signal });
        if (!control.signal.aborted) setVerdict({ ...value, code: context.code });
      } catch (e) {
        if (!control.signal.aborted) setCheckError(messageOf(e));
      } finally {
        if (!control.signal.aborted) setChecking(false);
      }
    },
    [taught],
  );

  const judged = verdict?.code === code ? verdict : null;
  return {
    taught, written, error, start, check, checking, checkError,
    /** How many parts the code in the editor does. Null until it has been looked at. */
    done: goals && !mine && !judged ? null : Math.max(mine?.done ?? 0, judged?.done ?? 0),
    /** Why the code doesn't run yet, once the last change was looked at. */
    broken: mine?.code === code ? mine.error : "",
    looked: mine?.code === code,
    passes: mine?.code === code && mine.passes,
    say: judged?.say ?? "",
  };
}
export type LessonState = ReturnType<typeof useLesson>;
