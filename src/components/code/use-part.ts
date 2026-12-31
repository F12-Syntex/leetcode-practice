"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CodeContext } from "@/lib/ai/help";
import { runHere, runsHere, traceHere } from "@/lib/run";
import { readHow, type How } from "@/lib/teach/answers";
import { applyEdits, cut } from "@/lib/teach/lines";
import { readExplained, readSimplified, roundsOf, sameResults, type Explained, type Round, type Simplified } from "@/lib/teach/part";
import type { Problem } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

export type Act = "explain" | "simplify" | "values" | "ask";

export interface Picked {
  from: number;
  to: number;
  /** Just the piece that is highlighted, when that is less than its whole line. */
  bit: string;
}

/** Lines someone picked, and the code they were in then. */
export interface Part extends Picked {
  code: string;
}

export type Answer =
  | { act: "explain"; value: Explained }
  /** `same` is whether both versions were run and gave the same. */
  | { act: "simplify"; value: Simplified; same: boolean }
  /** One list of rounds for each example. `error` is why the code stopped, if it did. */
  | { act: "values"; examples: Round[][]; error: string }
  | { act: "ask"; question: string; value: How };

export interface PartState {
  part: Part;
  act: Act;
  busy: boolean;
  error: string;
  answer: Answer | null;
}

/** Help with the lines you picked. Nothing is asked twice for the same lines of the same code. */
export function usePart(problem: Problem, lang: string, context: () => CodeContext) {
  const [state, setState] = useState<PartState | null>(null);
  const stop = useRef<AbortController | null>(null);
  const kept = useRef(new Map<string, Answer>());
  useEffect(() => () => stop.current?.abort(), []);

  const close = useCallback(() => {
    stop.current?.abort();
    setState(null);
  }, []);

  const work = useCallback(
    async (part: Part, act: Act, question: string, signal: AbortSignal): Promise<Answer> => {
      const { code, from, to, bit } = part;
      const lines = cut(code, from, to);
      if (act === "values") {
        const { result, cases } = await traceHere(problem, lang, code);
        return { act, examples: cases.map((t) => roundsOf(t, code, from, to)), error: result.error ?? "" };
      }
      const about = [`Lines ${from} to ${to}:\n${lines}`, bit && `Of these they only mean this piece: ${bit}`, act === "ask" && `Their question: ${question}`].filter(Boolean).join("\n\n");
      const request = { ...context(), code, about };
      if (act === "explain") return { act, value: (await askFor({ ...request, kind: act }, (text) => readExplained(text, lines), { signal })).value };
      if (act === "ask") return { act, question, value: (await askFor({ ...request, kind: act }, readHow, { signal })).value };
      let same = false;
      const before = runsHere(problem, lang) ? runHere(problem, lang, code) : null;
      const { value } = await askFor(
        { ...request, kind: act },
        async (text) => {
          const read = readSimplified(text, lines);
          same = read.code !== "" && before !== null && sameResults(await before, await runHere(problem, lang, applyEdits(code, [{ from, to, code: read.code }])), problem.anyOrder);
          return read;
        },
        { signal },
      );
      return { act, value, same };
    },
    [problem, lang, context],
  );

  /** Opens the card, or shows something else about the same lines. A question waits until it is written. */
  const go = useCallback(
    async (part: Part, act: Act, question = "") => {
      stop.current?.abort();
      const key = JSON.stringify([act, part.from, part.to, part.bit, part.code, question.toLowerCase()]);
      const answer = kept.current.get(key) ?? null;
      const wait = act === "ask" && !question;
      setState({ part, act, busy: !answer && !wait, error: "", answer });
      if (answer || wait) return;
      const control = new AbortController();
      stop.current = control;
      try {
        const made = await work(part, act, question, control.signal);
        kept.current.set(key, made);
        if (!control.signal.aborted) setState({ part, act, busy: false, error: "", answer: made });
      } catch (error) {
        if (!control.signal.aborted) setState({ part, act, busy: false, error: messageOf(error), answer: null });
      }
    },
    [work],
  );

  return { state, go, close };
}
