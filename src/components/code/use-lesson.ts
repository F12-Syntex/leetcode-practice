"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SETTINGS, store, useApp } from "@/components/shell/app-state";
import type { CodeContext } from "@/lib/ai/help";
import { wordsIn } from "@/lib/glossary";
import { htmlToText } from "@/lib/html";
import { isSure, runHere, runsHere, traceHere } from "@/lib/run";
import { describeInput } from "@/lib/run/cases";
import { readVerdict, Unusable, type Verdict } from "@/lib/teach/answers";
import { allWords, filmOf, PHASES, readEarly, readMake, readMeet, readSimpler, readThink, type Build, type Cost, type First, type Frame, type Goal, type Idea, type PhaseId, type Piece, type Simpler, type Term, type Think } from "@/lib/teach/lesson";
import { goalsOf, partsDone, type Goals } from "@/lib/teach/progress";
import type { Problem, RunResult } from "@/lib/types";
import { askFor, messageOf } from "./ask-ai";

export interface Film {
  frames: Frame[];
  /** What it runs on, such as `strs = ["eat", "tea"]`. */
  input: string;
}
export interface Writing {
  parts: Build[];
  /** What your code is held against as you type. Null when it can't run here. */
  goals: Goals | null;
}
/** What is there of each phase. Undefined while it is still to come, and null when this problem has no use for it. */
export interface Lesson {
  words?: Term[] | null;
  problem?: Goal;
  first?: First | null;
  idea?: Idea;
  film?: Film | null;
  write?: Writing;
  cost?: Cost;
}

/** Code that is run for the lesson: their own language when it runs here, and JavaScript for the others. */
const played = (problem: Problem, lang: string, think: Think) => (runsHere(problem, lang) ? { lang, code: think.code } : { lang: "javascript", code: think.run });

/** Turns away a solution that doesn't work, by running it on the examples. */
async function proven(problem: Problem, lang: string, think: Think): Promise<Think> {
  const right = (r: RunResult, itsLang: string, name: string) => {
    if (r.ok || !isSure(itsLang, r)) return;
    if (r.error) throw new Unusable(`${name} stopped with "${r.error}".`);
    const wrong = r.cases.findIndex((c) => c.ok === false);
    if (wrong >= 0) throw new Unusable(`${name} gives ${r.cases[wrong].got} for ${describeInput(problem.cases[wrong].input, problem.signature)}, and it should give ${r.cases[wrong].expected}.`);
  };
  if (!runsHere(problem, "javascript")) return think;
  const own = runsHere(problem, lang);
  const it = played(problem, lang, think);
  if (!it.code) throw new Unusable(`"run" was empty. The solution isn't in a language that runs here, so it is needed in JavaScript too.`);
  right(await runHere(problem, it.lang, it.code), it.lang, own ? `The solution in "code"` : `The solution in "run"`);
  if (!own || !think.first?.code) return think;
  // The simple way is explained in words. Its code is only shown when it works.
  const simple = await runHere(problem, lang, think.first.code);
  return simple.ok ? think : { ...think, first: { ...think.first, code: "" } };
}

/** The solution as it runs on the example, and what your code is held against. */
async function made(problem: Problem, lang: string, think: Think, answer: string, strict: boolean): Promise<{ film: Film | null; write: Writing }> {
  const make = readMake(answer, think.code);
  let film: Film | null = null;
  if (runsHere(problem, "javascript")) {
    const it = played(problem, lang, think);
    for (const input of [think.input, problem.cases[0].input]) {
      if (film || !input) continue;
      const { result, cases } = await traceHere(problem, it.lang, it.code, [{ input, expected: null }]);
      const frames = cases[0] && !result.error ? filmOf(make, cases[0]) : [];
      if (frames.length > 1) film = { frames, input: describeInput(input, problem.signature) };
    }
    if (!film && strict) throw new Unusable(`Nothing in "film" could be shown. Check that "picture" and "says" only use variables of the code to run, and that each "line" is one of its lines.`);
  }
  if (!runsHere(problem, lang)) return { film, write: { parts: make.parts, goals: null } };
  const runs = await Promise.all(make.parts.map((p) => traceHere(problem, lang, p.code)));
  // When it can't be sure about the language, your code is checked by the AI instead.
  return { film, write: { parts: make.parts, goals: runs.at(-1)!.result.ok ? goalsOf(make.parts, runs) : null } };
}

const PAUSE_MS = 450;
const NOBODY = { busy: false, error: "" };
const numbered = (code: string) => code.split("\n").map((l, i) => `${i + 1}: ${l}`).join("\n");

/** The walkthrough for a problem: written once by the AI, one piece at a time, then kept. Your code is checked against it as you type. */
export function useLesson(problem: Problem, lang: string, code: string, open: boolean) {
  const { slug } = problem;
  const { status } = useApp();
  const ai = status?.ai ?? false;
  const known = useMemo(() => wordsIn(`${problem.title} ${htmlToText(problem.content)}`), [problem]);
  const [lesson, setLesson] = useState<Lesson>({});
  const [jobs, setJobs] = useState<Record<Piece, { busy: boolean; error: string }>>({ meet: NOBODY, think: NOBODY, make: NOBODY });
  const [phase, setPhase] = useState<PhaseId>("words");
  const [part, setPart] = useState(0);
  /** What was said again in other words, by phase. */
  const [simpler, setSimpler] = useState<Record<string, Simpler[]>>({});
  const [simplifying, setSimplifying] = useState({ at: "", busy: false, error: "" });
  const [mine, setMine] = useState<{ code: string; done: number; error: string; passes: boolean } | null>(null);
  const [verdict, setVerdict] = useState<(Verdict & { code: string }) | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const stop = useRef<AbortController | null>(null);
  /** Pieces that are being made. Asking again while one is on its way changes nothing. */
  const running = useRef(new Map<Piece, Promise<unknown>>());

  useEffect(() => () => stop.current?.abort(), []);
  /** Leaving the page stops everything. */
  const signal = () => {
    if (!stop.current || stop.current.signal.aborted) stop.current = new AbortController();
    return stop.current.signal;
  };

  /** Gets one piece: the one that was kept, or a new one. Null when it couldn't be made. */
  const get = useCallback(
    <T,>(piece: Piece, context: CodeContext, about: string, read: (answer: string, strict: boolean) => T | Promise<T>, onText?: (sofar: string) => void): Promise<T | null> => {
      const under = running.current.get(piece) as Promise<T | null> | undefined;
      if (under) return under;
      const say = (busy: boolean, error = "") => setJobs((all) => ({ ...all, [piece]: { busy, error } }));
      const work = async (): Promise<T | null> => {
        const stopped = signal();
        say(true);
        const kept = await store.taught(slug, `lesson:${piece}`, lang);
        if (kept) {
          try {
            const value = await read(kept.answer, false);
            say(false);
            return value;
          } catch {
            // Made by an older version, or the examples changed. A new one is written.
          }
        }
        if (!ai) {
          say(false);
          return null;
        }
        /** What went wrong is kept, with the model it came from, so that it can be looked into. */
        const failed = async (answer: string, why: string) => {
          const model = (await store.setting<string>(SETTINGS.model)) ?? "";
          await store.saveTaught({ slug, kind: `failed:${piece}`, lang, code: "", answer: JSON.stringify({ why, model, answer }), at: Date.now() });
        };
        let strict = true;
        try {
          const { value, answer } = await askFor({ ...context, kind: piece, about }, (text) => {
            const now = strict;
            strict = false;
            return read(text, now);
          }, { signal: stopped, onText, onUnusable: (text, why) => void failed(text, why) });
          if (stopped.aborted) return null;
          await store.saveTaught({ slug, kind: `lesson:${piece}`, lang, code: "", answer, at: Date.now() });
          say(false);
          return value;
        } catch (e) {
          if (stopped.aborted) return null;
          say(false, messageOf(e));
          if (!/twice in a row/.test(messageOf(e))) await failed("", messageOf(e));
          return null;
        }
      };
      const done = work().finally(() => running.current.delete(piece));
      running.current.set(piece, done);
      return done;
    },
    [slug, lang, ai],
  );

  const start = useCallback(
    async (context: CodeContext, starter: string) => {
      const add = (more: Lesson) => setLesson((l) => ({ ...l, ...more }));
      /** Once a phase can be read it stays as it is, unless what comes at the end is different. */
      const early = (sofar: string) => {
        const { words, first, ...rest } = readEarly(sofar);
        const all = words && allWords(known, words);
        // Its code hasn't been tried yet.
        const simple = first && { ...first, code: "" };
        setLesson((l) => ({ ...rest, ...(first !== undefined && { first: simple }), ...l, ...(all && { words: all.length ? all : null }) }));
      };
      if (known.length) setLesson((l) => ({ words: allWords(known, []), ...l }));
      const examples = `Examples, with one JSON value on each line:\n${problem.cases.map((c) => `${c.input}\nanswer: ${c.expected ?? "not given"}`).join("\n\n")}`;
      const begin = `<start>\n${starter}\n</start>`;
      const needsRun = !runsHere(problem, lang) && runsHere(problem, "javascript");

      void get("meet", context, [known.length > 0 && `The app explains these words already: ${known.map((w) => w.word.toLowerCase()).join(", ")}.`, examples].filter(Boolean).join("\n\n"), readMeet, early).then((meet) => {
        if (!meet) return;
        const words = allWords(known, meet.words);
        add({ words: words.length ? words : null, problem: meet.problem });
      });

      const think = await get("think", context, [begin, examples, needsRun && `Give the finished solution in JavaScript as well, in "run", with the same names.`].filter(Boolean).join("\n\n"), (text) => proven(problem, lang, readThink(text)), early);
      if (!think) return;
      add({ first: think.first, idea: think.idea, cost: think.cost });

      const it = played(problem, lang, think);
      const about = [
        begin,
        `The idea: ${think.idea.title} ${think.idea.use}`,
        `<finished>\n${think.code}\n</finished>`,
        `The code to run in "film", with line numbers:\n${numbered(it.code || think.code)}`,
        `It runs on: ${think.input}`,
      ].join("\n\n");
      const rest = await get("make", context, about, (text, strict) => made(problem, lang, think, text, strict));
      if (rest) add(rest);
    },
    [problem, lang, known, get],
  );

  const goals = lesson.write?.goals ?? null;
  useEffect(() => {
    if (!open || !goals) return;
    let live = true;
    const timer = setTimeout(async () => {
      const did = await traceHere(problem, lang, code);
      if (live) setMine({ code, done: partsDone(goals, did), error: did.result.error ?? "", passes: did.result.ok });
    }, PAUSE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, goals, problem, lang, code]);

  /** Has the AI read the code, for work that running it can't judge. */
  const check = useCallback(
    async (context: CodeContext) => {
      const parts = lesson.write?.parts;
      if (!parts) return;
      setChecking(true);
      setCheckError("");
      const stopped = signal();
      const about = parts.map((p, i) => `Part ${i + 1}: ${p.name}\n${p.write}\n${p.code}`).join("\n\n");
      try {
        const { value } = await askFor({ ...context, kind: "check", about }, (text) => readVerdict(text, parts.length), { signal: stopped });
        if (!stopped.aborted) setVerdict({ ...value, code: context.code });
      } catch (e) {
        if (!stopped.aborted) setCheckError(messageOf(e));
      } finally {
        if (!stopped.aborted) setChecking(false);
      }
    },
    [lesson.write],
  );

  /** Explains one thing again, more simply each time. `now` is what was on the page, and `wrong` is what they picked. */
  const simplify = useCallback(
    async (context: CodeContext, at: string, now: object, wrong: string[]) => {
      if (!ai) return;
      const before = simpler[at] ?? [];
      const stopped = signal();
      setSimplifying({ at, busy: true, error: "" });
      const about = [
        lesson.problem && `What they are trying to do: ${lesson.problem.goal}`,
        `The part:\n${JSON.stringify(now)}`,
        wrong.length > 0 && `Wrong answers they picked:\n${wrong.join("\n")}`,
        before.length > 0 && `Already said:\n${before.map((x) => `${x.say}${x.question ? ` ${x.question.ask}` : ""}`).join("\n")}`,
      ].filter(Boolean).join("\n\n");
      try {
        const { value } = await askFor({ ...context, code: "", verdict: "", kind: "simpler", about }, readSimpler, { signal: stopped });
        if (stopped.aborted) return;
        setSimpler((all) => ({ ...all, [at]: [...(all[at] ?? []), value] }));
        setSimplifying({ at, busy: false, error: "" });
      } catch (e) {
        if (!stopped.aborted) setSimplifying({ at, busy: false, error: messageOf(e) });
      }
    },
    [lesson.problem, simpler, ai],
  );

  const judged = verdict?.code === code ? verdict : null;
  /** The phases this problem has. One that turns out to be of no use goes away. */
  const phases = PHASES.filter((p) => lesson[p.id] !== null);
  return {
    lesson, jobs, phases,
    phase: phases.some((p) => p.id === phase) ? phase : phases[0].id,
    setPhase, part, setPart, start, check, checking, checkError, simplify, simplifying, simpler,
    /** Something was asked for, or is there. */
    started: Object.keys(lesson).length > 0 || Object.values(jobs).some((j) => j.busy || j.error),
    /** How many of the parts to write the code in the editor does. Null until it has been looked at. */
    done: goals && !mine && !judged ? null : Math.max(mine?.done ?? 0, judged?.done ?? 0),
    /** Why the code doesn't run yet, once the last change was looked at. */
    broken: mine?.code === code ? mine.error : "",
    looked: mine?.code === code,
    passes: mine?.code === code && mine.passes,
    say: judged?.say ?? "",
  };
}
export type LessonState = ReturnType<typeof useLesson>;
