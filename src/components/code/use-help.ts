"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { store, useApp } from "@/components/shell/app-state";
import { COUNTS_AS_HELP, STEPPED, type CodeContext, type HelpKind } from "@/lib/ai/help";
import { fromSteps, toSteps } from "@/lib/ai/steps";
import { writtenHelp } from "@/lib/builtin";
import { askAi } from "./ask-ai";

export interface Answer {
  kind: HelpKind;
  line: number;
  text: string;
  busy: boolean;
  error: string;
  /** AI help isn't set up and there is no written help for this either. */
  needsSetup: boolean;
  /** Which step is shown, counted from 0. */
  step: number;
  /** A step is being said again in simpler words. */
  simplifying: boolean;
  /** It came from the model, so there can be more of it. */
  live: boolean;
}

/** One answer at a time. Asking again replaces the last one. */
export function useHelp(slug: string) {
  const { status } = useApp();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const stop = useRef<AbortController | null>(null);
  /** Given on this visit, so the next one goes further. */
  const hints = useRef<string[]>([]);
  const asked = useRef<CodeContext | null>(null);

  const close = useCallback(() => {
    stop.current?.abort();
    setAnswer(null);
  }, []);

  useEffect(() => () => stop.current?.abort(), []);

  const ask = useCallback(
    async (kind: HelpKind, line: number, context: CodeContext, about = "") => {
      stop.current?.abort();
      const now: Answer = { kind, line, text: "", busy: true, error: "", needsSetup: false, step: 0, simplifying: false, live: Boolean(status?.ai) };
      asked.current = context;
      const count = () => COUNTS_AS_HELP[kind] && void store.updateSession(slug, () => ({ usedHelp: true }));

      if (!status?.ai) {
        const text = written(slug, kind, hints.current.length);
        if (kind === "hint" && text) hints.current.push(text);
        if (text) count();
        setAnswer({ ...now, text, busy: false, needsSetup: !text });
        return;
      }

      const control = new AbortController();
      stop.current = control;
      count();
      setAnswer(now);
      try {
        const text = await askAi({ ...context, kind, line, about: kind === "hint" ? hints.current.join("\n\n") : about }, (t) => !control.signal.aborted && setAnswer((a) => a && { ...a, text: t }), control.signal);
        if (control.signal.aborted) return;
        if (kind === "hint") hints.current.push(text);
        setAnswer((a) => a && { ...a, text, busy: false });
      } catch (error) {
        if (!control.signal.aborted) setAnswer((a) => a && ({ ...a, busy: false, error: error instanceof Error ? error.message : "Something went wrong." }));
      }
    },
    [slug, status],
  );

  const goTo = useCallback((step: number) => setAnswer((a) => a && { ...a, step }), []);

  /** Swaps the step that is shown for one in simpler words. */
  const simplify = useCallback(async () => {
    if (!answer || !asked.current) return;
    const { kind, line, step, text } = answer;
    const steps = STEPPED[kind] ? toSteps(text) : [{ title: "", text }];
    const control = new AbortController();
    stop.current = control;
    const set = (change: Partial<Answer>) => control.signal.aborted || setAnswer((a) => a && { ...a, ...change });
    set({ simplifying: true, error: "" });
    try {
      const simple = await askAi({ ...asked.current, kind: "simpler", line, about: steps[step].text }, () => {}, control.signal);
      set({ simplifying: false, text: fromSteps(steps.map((s, i) => (i === step ? { ...s, text: simple.trim() } : s))) });
    } catch (error) {
      set({ simplifying: false, error: error instanceof Error ? error.message : "Something went wrong." });
    }
  }, [answer]);

  return { answer, ask, close, goTo, simplify };
}

/** Help that ships with the built-in problems. */
function written(slug: string, kind: HelpKind, hintsGiven: number): string {
  const help = writtenHelp(slug);
  if (!help) return "";
  if (kind === "hint") return help.hints[hintsGiven % help.hints.length];
  if (kind === "breakdown") return help.hints.join("\n---\n");
  if (kind === "cost") return `The usual solution takes ${help.cost}`;
  if (kind === "review") return `### How it works\n${help.how}\n---\n### How fast it is\n${help.cost}`;
  return "";
}
