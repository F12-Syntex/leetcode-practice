"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { practice, store } from "@/components/shell/app-state";
import type { Bug, CodeContext } from "@/lib/ai/help";
import { LeetCodeError } from "@/lib/leetcode/error";
import { runHere, runsHere } from "@/lib/run";
import { describeInput } from "@/lib/run/cases";
import type { Attempt, Problem, RunResult } from "@/lib/types";
import { askForBug } from "./ask-claude";

/** What opens under a line after a check. */
export type CheckNote =
  | { kind: "stopped"; code: string; line: number | null; title: string; detail: string }
  | {
      kind: "failed";
      code: string;
      line: number | null;
      title: string;
      detail: string;
      looking: boolean;
      bug: Bug | null;
      error: string;
      /** The code before the fix went in, or null while it hasn't. */
      before: string | null;
      /** The code changed after submitting, so the fix is shown but not put in. */
      stale: boolean;
    }
  | { kind: "solved"; code: string; attempt: Attempt }
  | { kind: "waiting"; code: string };

interface Submission {
  lang: string;
  code: string;
  durationS: number;
  context: () => CodeContext;
  ai: boolean;
  connected: boolean;
}

const short = (s: string) => (s.length > 44 ? `${s.slice(0, 42)}…` : s);

/** The first thing that went wrong, in one sentence. */
function wrong(result: RunResult): { title: string; detail: string } {
  if (result.error) return { title: result.line ? `It stopped on line ${result.line}.` : "It stopped before finishing.", detail: result.error };
  const i = result.cases.findIndex((c) => c.ok === false);
  const c = result.cases[i];
  return { title: `Example ${i + 1} gave ${short(c.got) || "nothing"} and should give ${short(c.expected ?? "")}.`, detail: "" };
}

export function useCheck(problem: Problem) {
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [note, setNote] = useState<CheckNote | null>(null);
  const latest = useRef<{ result: RunResult | null; attempt: Attempt | null }>({ result: null, attempt: null });
  const looking = useRef<AbortController | null>(null);

  const keep = useCallback((r: RunResult | null, a: Attempt | null) => {
    latest.current = { result: r, attempt: a };
    setResult(r);
    setAttempt(a);
  }, []);

  const closeNote = useCallback(() => {
    looking.current?.abort();
    setNote(null);
  }, []);

  const clear = useCallback(() => {
    closeNote();
    keep(null, null);
  }, [closeNote, keep]);

  /** Runs the examples. Returns null, with a note that says why, when they couldn't be run. */
  const examples = useCallback(
    async (lang: string, code: string, connected: boolean): Promise<RunResult | null> => {
      if (runsHere(problem, lang)) return runHere(problem, code);
      const stop = (title: string, detail: string) => {
        setNote({ kind: "stopped", code, line: null, title, detail });
        return null;
      };
      if (!connected) {
        return lang === "javascript"
          ? stop("This problem's examples can't run in the browser.", "Connect LeetCode in Settings to run them there.")
          : stop("Only JavaScript runs in the browser.", "Connect LeetCode in Settings to run other languages.");
      }
      try {
        return await practice.runThere(problem, lang, code);
      } catch (error) {
        return stop("Couldn't run it.", error instanceof LeetCodeError ? error.message : "Something went wrong. Try again.");
      }
    },
    [problem],
  );

  const run = useCallback(
    async (lang: string, code: string, connected: boolean) => {
      setBusy("run");
      clear();
      const r = await examples(lang, code, connected);
      keep(r, null);
      if (r?.error) setNote({ kind: "stopped", code, line: r.line, ...wrong(r) });
      setBusy(null);
    },
    [clear, examples, keep],
  );

  /** Saves the try and gets it checked. Returns true when it passed. */
  const submit = useCallback(
    async ({ lang, code, durationS, context, ai, connected }: Submission): Promise<boolean> => {
      setBusy("submit");
      clear();
      try {
        const checked = runsHere(problem, lang) ? await runHere(problem, code) : null;
        setResult(checked);
        const usedHelp = (await store.session(problem.slug))?.usedHelp ?? false;
        const a = await practice.submit({ slug: problem.slug, lang, code, durationS, usedHelp }, checked, connected);
        // The examples can pass while a hidden test fails, so the verdict decides what is shown.
        keep(checked, a);

        if (a.status === "accepted") {
          setNote({ kind: "solved", code, attempt: a });
          return true;
        }
        if (a.status !== "failed") {
          setNote(a.status === "judging" ? { kind: "waiting", code } : { kind: "stopped", code, line: null, title: "Saved, but not checked.", detail: a.unsent });
          return false;
        }

        const byExample = checked && !checked.ok ? wrong(checked) : null;
        const failed: CheckNote = {
          kind: "failed",
          code,
          line: checked?.line ?? null,
          title: byExample?.title ?? `${a.verdict}${a.passed !== null && a.total ? `. It passed ${a.passed} of ${a.total} tests` : ""}.`,
          detail: byExample ? byExample.detail : a.detail,
          looking: ai,
          bug: null,
          error: "",
          before: null,
          stale: false,
        };
        setNote(failed);
        if (ai) {
          const control = new AbortController();
          looking.current = control;
          // Not awaited: the buttons work again while Claude reads the code.
          void askForBug(context(), control.signal).then(
            (bug) => control.signal.aborted || setNote({ ...failed, looking: false, bug, line: bug.line }),
            (e: Error) => control.signal.aborted || setNote({ ...failed, looking: false, error: e.message }),
          );
        }
        return false;
      } catch (error) {
        setNote({ kind: "stopped", code, line: null, title: "Something went wrong while saving.", detail: error instanceof Error ? error.message : String(error) });
        return false;
      } finally {
        setBusy(null);
      }
    },
    [clear, keep, problem],
  );

  const showFix = useCallback((before: string, stale: boolean) => {
    setNote((n) => (n?.kind === "failed" ? { ...n, before, stale, line: n.bug && !stale ? n.bug.fix.from + n.bug.fix.code.split("\n").length - 1 : n.line } : n));
  }, []);

  /** The outcome in words, for Claude. */
  const verdict = useCallback((): string => {
    const { result: r, attempt: a } = latest.current;
    const words = a ? [a.verdict, a.detail] : [];
    if (r?.error) words.push(r.error);
    r?.cases.forEach((c, i) => {
      if (c.ok === false) words.push(`Example ${i + 1}: ${describeInput(problem.cases[i]?.input ?? "", problem.signature)}\nGot ${c.got}\nExpected ${c.expected}`);
    });
    return [...new Set(words.filter(Boolean))].join("\n");
  }, [problem]);

  return useMemo(() => {
    const summary = (): { text: string; tone: "ok" | "bad" | "plain" } => {
      if (busy === "submit") return { text: "Checking", tone: "plain" };
      if (attempt?.status === "judging") return { text: "Waiting for LeetCode", tone: "plain" };
      if (attempt?.checkedBy === "leetcode") {
        const tests = attempt.passed !== null && attempt.total ? ` ${attempt.passed} of ${attempt.total}` : "";
        return attempt.status === "accepted" ? { text: "Accepted", tone: "ok" } : { text: `${attempt.verdict}${tests}`, tone: "bad" };
      }
      if (!result) return { text: "", tone: "plain" };
      if (result.error) return { text: "Error", tone: "bad" };
      const passed = result.cases.filter((c) => c.ok !== false).length;
      return { text: `${passed} of ${result.cases.length} passed`, tone: result.ok ? "ok" : "bad" };
    };
    return { busy, result, note, run, submit, clear, closeNote, showFix, verdict, summary };
  }, [busy, result, attempt, note, run, submit, clear, closeNote, showFix, verdict]);
}

export type Check = ReturnType<typeof useCheck>;
