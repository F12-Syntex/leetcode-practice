"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { practice, store } from "@/components/shell/app-state";
import { explainError } from "@/lib/explain-error";
import { LeetCodeError } from "@/lib/leetcode/error";
import { isSure, runHere, runsHere } from "@/lib/run";
import { describeInput } from "@/lib/run/cases";
import { sameCode } from "@/lib/teach/lines";
import type { Attempt, Case, Problem, RunResult } from "@/lib/types";

/** What opens under a line after a check. */
export type CheckNote =
  | { kind: "stopped"; code: string; title: string; detail: string }
  | {
      /** Your code went wrong, on the examples or on LeetCode. */
      kind: "failed";
      code: string;
      line: number | null;
      title: string;
      error: string;
      means: string;
      /** The input it went wrong on, such as `s = "rat"`. */
      input: string;
    }
  | { kind: "solved"; code: string; attempt: Attempt }
  | { kind: "waiting"; code: string };

interface Submission {
  lang: string;
  code: string;
  durationS: number | null;
  connected: boolean;
}

const short = (s: string) => (s.length > 44 ? `${s.slice(0, 42)}…` : s);

type Failed = CheckNote & { kind: "failed" };

/** What the note says when code stops with an error. */
function stoppedNote(problem: Problem, code: string, detail: string, line: number | null, input: string, about = ""): Failed {
  const e = explainError(detail, code);
  const at = line ?? e.line;
  const seen = e.input ? describeInput(e.input, problem.signature) : input;
  return { kind: "failed", code, line: at, title: `${at ? `Your code stopped on line ${at}.` : "Your code stopped before finishing."}${about}`, error: e.error, means: e.means, input: seen };
}

/** The first thing that went wrong when it ran on the examples. */
function failedNote(problem: Problem, code: string, result: RunResult, here: boolean): Failed {
  const input = (i: number) => (problem.cases[i] ? describeInput(problem.cases[i].input, problem.signature) : "");
  // In the browser the examples before the one that stopped it are all there. LeetCode doesn't say how far it got.
  if (result.error) return stoppedNote(problem, code, result.error, result.line, here && result.line ? input(result.cases.length) : "");
  const i = result.cases.findIndex((c) => c.ok === false);
  if (i < 0) return { kind: "failed", code, line: null, title: "It didn't pass the examples.", error: "", means: "", input: "" };
  const c = result.cases[i];
  return { kind: "failed", code, line: null, title: `Example ${i + 1} gave ${short(c.got) || "nothing"} and should give ${short(c.expected ?? "")}.`, error: "", means: "", input: input(i) };
}

/** LeetCode's words for a wrong answer on a hidden test. */
const HIDDEN = /^Input:\n([\s\S]*?)\n\nYour answer:\n([\s\S]*?)\n\nExpected:\n([\s\S]*)$/;

function judgedNote(problem: Problem, code: string, a: Attempt): Failed {
  const tests = a.passed !== null && a.total ? ` It passed ${a.passed} of ${a.total} tests.` : "";
  const hidden = HIDDEN.exec(a.detail);
  if (!hidden) return a.verdict === "Wrong Answer" ? { kind: "failed", code, line: null, title: `Wrong answer.${tests}`, error: "", means: "", input: "" } : stoppedNote(problem, code, a.detail || a.verdict, null, "", tests);
  const [, input, got, expected] = hidden;
  return { kind: "failed", code, line: null, title: `One test gave ${short(got) || "nothing"} and should give ${short(expected)}.${tests}`, error: "", means: "", input: describeInput(input, problem.signature) };
}

export function useCheck(problem: Problem) {
  const [busy, setBusy] = useState<"run" | "submit" | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [note, setNote] = useState<CheckNote | null>(null);
  /** The last note, for when it was closed and is wanted again. */
  const last = useRef<CheckNote | null>(null);
  const [checked, setChecked] = useState("");
  const say = useCallback((n: CheckNote) => {
    last.current = n;
    setNote(n);
  }, []);
  const openNote = useCallback(() => setNote(last.current), []);
  const latest = useRef<{ code: string; result: RunResult | null; attempt: Attempt | null }>({ code: "", result: null, attempt: null });

  const keep = useCallback((r: RunResult | null, a: Attempt | null) => {
    latest.current = { ...latest.current, result: r, attempt: a };
    setResult(r);
    setAttempt(a);
  }, []);

  const closeNote = useCallback(() => {
    setNote(null);
  }, []);

  const clear = useCallback(() => {
    closeNote();
    last.current = null;
    keep(null, null);
  }, [closeNote, keep]);

  /** Runs the examples. Returns null, with a note that says why, when they couldn't be run. */
  const examples = useCallback(
    async (lang: string, code: string, connected: boolean): Promise<{ r: RunResult; here: boolean } | null> => {
      const own = runsHere(problem, lang) ? await runHere(problem, lang, code) : null;
      if (own && (!connected || isSure(lang, own))) return { r: own, here: true };
      const stop = (title: string, detail: string) => {
        say({ kind: "stopped", code, title, detail });
        return null;
      };
      if (!connected) {
        return ["javascript", "python", "python3"].includes(lang)
          ? stop("This problem's examples can't run in the browser.", "Connect LeetCode in Settings to run them there.")
          : stop("Only Python and JavaScript run in the browser.", "Connect LeetCode in Settings to run other languages.");
      }
      try {
        return { r: await practice.runThere(problem, lang, code), here: false };
      } catch (error) {
        if (own) return { r: own, here: true };
        return stop("Couldn't run it.", error instanceof LeetCodeError ? error.message : "Something went wrong. Try again.");
      }
    },
    [problem, say],
  );

  const run = useCallback(
    async (lang: string, code: string, connected: boolean): Promise<RunResult | null> => {
      setBusy("run");
      clear();
      latest.current.code = code;
      setChecked(code);
      const ran = await examples(lang, code, connected);
      const r = ran?.r ?? null;
      keep(r, null);
      if (ran && !ran.r.ok) say(failedNote(problem, code, ran.r, ran.here));
      setBusy(null);
      return r;
    },
    [problem, clear, examples, keep, say],
  );

  /** Saves the try and gets it checked. Returns it with how it went, or null when it couldn't be saved. */
  const submit = useCallback(
    async ({ lang, code, durationS, connected }: Submission): Promise<Attempt | null> => {
      setBusy("submit");
      clear();
      latest.current.code = code;
      setChecked(code);
      try {
        const own = runsHere(problem, lang) ? await runHere(problem, lang, code) : null;
        const tried = own && (!connected || isSure(lang, own)) ? own : null;
        setResult(tried);
        const usedHelp = (await store.session(problem.slug))?.usedHelp ?? false;
        const a = await practice.submit({ slug: problem.slug, lang, code, durationS, usedHelp }, tried, connected);
        // The examples can pass while a hidden test fails, so the verdict decides what is shown.
        keep(tried, a);

        if (a.status === "accepted") {
          say({ kind: "solved", code, attempt: a });
          return a;
        }
        if (a.status !== "failed") {
          say(a.status === "judging" ? { kind: "waiting", code } : { kind: "stopped", code, title: "Saved, but not checked.", detail: a.unsent });
          return a;
        }

        say(tried && !tried.ok ? failedNote(problem, code, tried, true) : judgedNote(problem, code, a));
        return a;
      } catch (error) {
        say({ kind: "stopped", code, title: "Something went wrong while saving.", detail: error instanceof Error ? error.message : String(error) });
        return null;
      } finally {
        setBusy(null);
      }
    },
    [clear, keep, problem, say],
  );

  /** The input the last check went wrong on, or null. */
  const failing = useCallback((): Case | null => {
    const { result: r, attempt: a } = latest.current;
    const [, crashed] = (r?.error ?? "").split("\n\nInput:\n");
    if (crashed) return { input: crashed, expected: null };
    const i = r && !r.ok ? (r.error ? r.cases.length : r.cases.findIndex((c) => c.ok === false)) : -1;
    if (problem.cases[i]) return problem.cases[i];
    // LeetCode names the hidden test in its answer.
    const hidden = HIDDEN.exec(a?.detail ?? "");
    if (hidden) return { input: hidden[1], expected: hidden[3] };
    const [, stoppedOn] = (a?.detail ?? "").split("\n\nInput:\n");
    return stoppedOn ? { input: stoppedOn, expected: null } : null;
  }, [problem]);

  /** The outcome in words, for the AI. Empty when this isn't the code that was checked. */
  const verdict = useCallback((code: string): string => {
    const { code: checkedCode, result: r, attempt: a } = latest.current;
    if (!sameCode(checkedCode, code)) return "";
    const words = a ? [a.verdict, a.detail] : [];
    if (r?.error) words.push(r.error);
    r?.cases.forEach((c, i) => {
      if (c.ok === false) words.push(`Example ${i + 1}: ${describeInput(problem.cases[i]?.input ?? "", problem.signature)}\nGot ${c.got}\nExpected ${c.expected}`);
    });
    if (r?.ok && r.cases.length) words.push(`It works on all ${r.cases.length} examples.`);
    return [...new Set(words.filter(Boolean))].join("\n");
  }, [problem]);

  return useMemo(() => {
    const summary = (): { text: string; tone: "ok" | "bad" | "wait" | "plain" } => {
      if (busy === "submit") return { text: "Checking", tone: "plain" };
      if (attempt?.status === "judging") return { text: "Waiting for LeetCode", tone: "wait" };
      if (attempt?.checkedBy === "leetcode") {
        const tests = attempt.passed !== null && attempt.total ? ` ${attempt.passed} of ${attempt.total}` : "";
        return attempt.status === "accepted" ? { text: "Accepted", tone: "ok" } : { text: `${attempt.verdict}${tests}`, tone: "bad" };
      }
      if (!result) return { text: "", tone: "plain" };
      if (result.error) return { text: "Error", tone: "bad" };
      const passed = result.cases.filter((c) => c.ok !== false).length;
      return { text: `${passed} of ${result.cases.length} passed`, tone: result.ok ? "ok" : "bad" };
    };
    /** The code that was checked last works, as far as anyone checked. */
    const passed = attempt ? attempt.status === "accepted" : (result?.ok ?? false);
    return { busy, result, note, checked, passed, run, submit, clear, closeNote, openNote, failing, verdict, summary };
  }, [busy, result, attempt, note, checked, run, submit, clear, closeNote, openNote, failing, verdict]);
}

export type Check = ReturnType<typeof useCheck>;
