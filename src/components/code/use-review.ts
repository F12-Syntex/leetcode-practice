"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { practice, store } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { ago, languageName } from "@/lib/format";
import { runHere, runsHere } from "@/lib/run";
import { describeInput } from "@/lib/run/cases";
import { Unusable } from "@/lib/teach/answers";
import { sameCode } from "@/lib/teach/lines";
import { proven, readReview, type Review } from "@/lib/teach/review";
import type { Attempt, Problem, RunResult } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

export interface Reviewed {
  /** The try it is about. */
  attempt: Attempt;
  review: Review | null;
  /** What it was compared with. */
  other: Attempt | null;
  /** The better code was run and passes the examples. */
  ran: boolean;
  error: string;
}

const check = (result: RunResult, problem: Problem) => {
  if (result.error) throw new Unusable(`The code with the changes made stopped with "${result.error}".`);
  const wrong = result.cases.findIndex((c) => c.ok === false);
  const input = problem.cases[wrong]?.input;
  if (wrong >= 0) throw new Unusable(`The code with the changes made gives ${result.cases[wrong].got}${input ? ` for ${describeInput(input, problem.signature)}` : ""}, and it should give ${result.cases[wrong].expected}.`);
};

/** Runs the changes on the examples. In the app each one is tried, and those that don't work are left out. Otherwise LeetCode runs all of them together, once. */
async function tryOut(problem: Problem, lang: string, mine: string, review: Review, connected: boolean): Promise<{ review: Review; ran: boolean }> {
  if (!review.better) return { review, ran: false };
  // When their own code doesn't run here, that says something about the app and not about the changes.
  if (runsHere(problem, lang) && (await runHere(problem, lang, mine)).ok) {
    return { review: await proven(review, mine, async (code) => check(await runHere(problem, lang, code), problem)), ran: true };
  }
  if (!connected) return { review, ran: false };
  let result: RunResult;
  try {
    result = await practice.runThere(problem, lang, review.better);
  } catch {
    // LeetCode couldn't be reached, which says nothing about the code.
    return { review, ran: false };
  }
  check(result, problem);
  return { review, ran: result.ok };
}

/** The last other solution that was accepted, in any language. */
const otherOf = (attempts: Attempt[], a: Attempt) => attempts.findLast((x) => x.id !== a.id && x.status === "accepted" && x.code.trim() && !sameCode(x.code, a.code)) ?? null;

/** The review of a solution that was accepted, today's or an old one. Each is written once and kept. */
export function useReview(problem: Problem) {
  const { slug } = problem;
  const [reviewed, setReviewed] = useState<Reviewed | null>(null);
  /** The code reviewed last, for the line that says what was read. */
  const [seen, setSeen] = useState<{ code: string; at: number } | null>(null);
  /** The improvement whose lines are lit up. -1 is none of them. */
  const [at, setAt] = useState(0);
  /** That improvement is written into the code, to use or not. */
  const [rewriting, setRewriting] = useState(false);
  const stop = useRef<AbortController | null>(null);

  useEffect(() => () => stop.current?.abort(), []);

  const start = useCallback(
    async (attempt: Attempt, context: Omit<CodeContext, "code" | "lang" | "verdict">, connected: boolean) => {
      stop.current?.abort();
      const control = new AbortController();
      stop.current = control;
      const { code, lang } = attempt;
      const say = (r: Partial<Reviewed>) => {
        if (control.signal.aborted) return;
        setReviewed({ attempt, review: null, other: null, ran: false, error: "", ...r });
        if (r.review) setSeen({ code, at: Date.now() });
      };
      say({});
      setAt(0);
      setRewriting(false);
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
        const { value: { review, ran } } = await askFor(
          { ...context, kind: "review", lang: languageName(lang), code, verdict, about },
          (text) => tryOut(problem, lang, code, readReview(text, code), connected),
          { signal: control.signal },
        );
        // Kept as it was settled, so the changes that didn't work don't come back.
        await store.saveTaught({ slug, kind: "review", lang: `${lang}:${attempt.id}`, code, answer: JSON.stringify(review), at: Date.now(), other: other?.id ?? null, ran });
        say({ review, other, ran });
      } catch (error) {
        say({ error: messageOf(error) });
      }
    },
    [slug, problem],
  );

  return { reviewed, seen, at, setAt, rewriting, setRewriting, start };
}
