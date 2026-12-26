"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { store, useApp } from "@/components/shell/app-state";
import { COUNTS_AS_HELP, type CodeContext, type HelpKind } from "@/lib/ai/help";
import { writtenHelp } from "@/lib/builtin";
import { askClaude } from "./ask-claude";

export interface Answer {
  kind: HelpKind;
  line: number;
  text: string;
  busy: boolean;
  error: string;
  /** Claude isn't set up and there is no written help for this either. */
  needsSetup: boolean;
}

/** One answer at a time. Asking again replaces the last one. */
export function useHelp(slug: string) {
  const { status } = useApp();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const stop = useRef<AbortController | null>(null);
  const hintsGiven = useRef(0);

  const close = useCallback(() => {
    stop.current?.abort();
    setAnswer(null);
  }, []);

  useEffect(() => () => stop.current?.abort(), []);

  const ask = useCallback(
    async (kind: HelpKind, line: number, context: CodeContext) => {
      stop.current?.abort();
      const now: Answer = { kind, line, text: "", busy: true, error: "", needsSetup: false };
      const count = () => COUNTS_AS_HELP[kind] && void store.updateSession(slug, () => ({ usedHelp: true }));

      if (!status?.ai) {
        const text = written(slug, kind, hintsGiven.current);
        if (kind === "hint" && text) hintsGiven.current++;
        if (text) count();
        setAnswer({ ...now, text, busy: false, needsSetup: !text });
        return;
      }

      const control = new AbortController();
      stop.current = control;
      count();
      setAnswer(now);
      try {
        const text = await askClaude({ ...context, kind, line }, (t) => !control.signal.aborted && setAnswer({ ...now, text: t }), control.signal);
        if (!control.signal.aborted) setAnswer({ ...now, text, busy: false });
      } catch (error) {
        if (!control.signal.aborted) setAnswer((a) => ({ ...now, text: a?.text ?? "", busy: false, error: error instanceof Error ? error.message : "Something went wrong." }));
      }
    },
    [slug, status],
  );

  return { answer, ask, close };
}

/** Help that ships with the built-in problems. */
function written(slug: string, kind: HelpKind, hintsGiven: number): string {
  const help = writtenHelp(slug);
  if (!help) return "";
  if (kind === "hint") return help.hints[hintsGiven % help.hints.length];
  if (kind === "breakdown") return help.hints.map((h, i) => `${i + 1}. ${h}`).join("\n");
  if (kind === "cost") return `The usual solution takes ${help.cost}`;
  if (kind === "review") return `${help.how}\n\n**Cost:** ${help.cost}`;
  return "";
}
