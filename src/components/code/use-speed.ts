"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { store } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { growHere, runsHere } from "@/lib/run";
import { readSpeed, type Speed } from "@/lib/teach/answers";
import type { Problem } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

const SIZES = [4, 8, 16, 32, 64, 128, 256, 512];

export interface Fast {
  code: string;
  speed: Speed | null;
  error: string;
  /** How often each line ran for each size. Empty when the code can't run here. */
  runs: { size: number; counts: number[] }[];
}

/** How fast your code is, measured by running it on bigger and bigger inputs. */
export function useSpeed(problem: Problem, lang: string) {
  const { slug } = problem;
  const [fast, setFast] = useState<Fast | null>(null);
  const stop = useRef<AbortController | null>(null);

  const close = useCallback(() => {
    stop.current?.abort();
    setFast(null);
  }, []);
  useEffect(() => () => stop.current?.abort(), []);

  const start = useCallback(
    async (context: CodeContext) => {
      stop.current?.abort();
      const control = new AbortController();
      stop.current = control;
      const { code } = context;
      setFast({ code, speed: null, error: "", runs: [] });
      try {
        const kept = await store.taught(slug, "speed", lang);
        let speed: Speed;
        if (kept?.code === code) speed = readSpeed(kept.answer);
        else {
          const s = problem.signature;
          const about = !s ? "Not known" : s.isClass ? "It is a class. Give two arguments: the list of method names, the class itself first, and a list with each one's arguments." : s.params.map((p) => `${p.name}: ${p.type}`).join("\n");
          const { value, answer } = await askFor({ ...context, kind: "speed", about }, readSpeed, { signal: control.signal });
          speed = value;
          await store.saveTaught({ slug, kind: "speed", lang, code, answer, at: Date.now() });
        }
        const runs = speed.grow && runsHere(problem, lang) ? await growHere(problem, lang, code, speed.grow, SIZES) : [];
        if (!control.signal.aborted) setFast({ code, speed, error: "", runs });
      } catch (error) {
        if (!control.signal.aborted) setFast({ code, speed: null, error: messageOf(error), runs: [] });
      }
    },
    [slug, lang, problem],
  );

  return { fast, start, close };
}
