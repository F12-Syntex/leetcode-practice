"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { practice, store } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { ago, languageName } from "@/lib/format";
import { isSure, runHere, runsHere } from "@/lib/run";
import { describeInput } from "@/lib/run/cases";
import { readReview, Unusable, type Review } from "@/lib/teach/answers";
import { sameCode } from "@/lib/teach/lines";
import type { Attempt, Problem, RunResult } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

export type View = "improve" | "code" | "good" | "compare";

export interface Reviewed {
  /** The try it is about. */
  attempt: Attempt;
  /** Its code was in the editor when the review was asked for, so the lines are there to point at. */
  inEditor: boolean;
  review: Review | null;
  /** What it was compared with. */
  other: Attempt | null;
  /** The better code was run and passes the examples. */
  ran: boolean;
  error: string;
}

/** Runs the better code on the examples. False when there is nowhere to run it. Throws Unusable when it's wrong. */
async function works(problem: Problem, lang: string, code: string, connected: boolean): Promise<boolean> {
  const here = runsHere(problem, lang) ? await runHere(problem, lang, code) : null;
  let result: RunResult;
  if (here && isSure(lang, here)) result = here;
  else if (!connected) return false;
  else {
    try {
      result = await practice.runThere(problem, lang, code);
    } catch {
      // LeetCode couldn't be reached, which says nothing about the code.
      return false;
    }
  }
  if (result.error) throw new Unusable(`The code in "better" stopped with "${result.error}".`);
  const wrong = result.cases.findIndex((c) => c.ok === false);
  const input = problem.cases[wrong]?.input;
  if (wrong >= 0) throw new Unusable(`The code in "better" gives ${result.cases[wrong].got}${input ? ` for ${describeInput(input, problem.signature)}` : ""}, and it should give ${result.cases[wrong].expected}.`);
  return result.ok;
}

/** The last other solution that was accepted, in any language. */
const otherOf = (attempts: Attempt[], a: Attempt) => attempts.findLast((x) => x.id !== a.id && x.status === "accepted" && x.code.trim() && !sameCode(x.code, a.code)) ?? null;

/** The review of a solution that was accepted, today's or an old one. Each is written once and kept. */
export function useReview(problem: Problem) {
  const { slug } = problem;
  const [reviewed, setReviewed] = useState<Reviewed | null>(null);
  /** The code reviewed last, for the line that says what was read. */
  const [seen, setSeen] = useState<{ code: string; at: number } | null>(null);
  /** Which improvement is shown, and which part of the review. */
  const [at, setAt] = useState(0);
  const [view, setView] = useState<View>("improve");
  const stop = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    stop.current?.abort();
    setReviewed(null);
  }, []);
  useEffect(() => () => stop.current?.abort(), []);

  const start = useCallback(
    async (attempt: Attempt, context: Omit<CodeContext, "code" | "lang" | "verdict">, connected: boolean, inEditor: boolean) => {
      stop.current?.abort();
      const control = new AbortController();
      stop.current = control;
      const { code, lang } = attempt;
      const say = (r: Partial<Reviewed>) => {
        if (control.signal.aborted) return;
        setReviewed({ attempt, inEditor, review: null, other: null, ran: false, error: "", ...r });
        if (!r.review) return;
        setSeen({ code, at: Date.now() });
        setView(r.review.changes.length ? "improve" : r.review.good.length ? "good" : "compare");
      };
      say({});
      setAt(0);
      try {
        const attempts = await store.attempts(slug);
        const kept = await store.review(slug, lang, code);
        if (kept) {
          try {
            return say({ review: readReview(kept.answer, code), ran: kept.ran ?? false, other: attempts.find((a) => a.id === kept.other) ?? null });
          } catch {
            // Made by an older version. A new one is written.
          }
        }
        const other = otherOf(attempts, attempt);
        const about = other ? `${languageName(other.lang)}, from ${ago(other.submittedAt, Date.now())}:\n${other.code}` : "";
        const verdict = [attempt.verdict, attempt.runtime, attempt.memory].filter(Boolean).join(", ");
        let ran = false;
        const { value: review, answer } = await askFor(
          { ...context, kind: "review", lang: languageName(lang), code, verdict, about },
          async (text) => {
            const read = readReview(text, code);
            ran = read.better ? await works(problem, lang, read.better, connected) : false;
            return read;
          },
          { signal: control.signal },
        );
        await store.saveTaught({ slug, kind: "review", lang: `${lang}:${attempt.id}`, code, answer, at: Date.now(), other: other?.id ?? null, ran });
        say({ review, other, ran });
      } catch (error) {
        say({ error: messageOf(error) });
      }
    },
    [slug, problem],
  );

  return { reviewed, seen, at, setAt, view, setView, start, close };
}
