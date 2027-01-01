"use client";

import { useCallback, useMemo, useState } from "react";
import { practice } from "@/components/shell/app-state";
import { ArrowUpRightIcon } from "@/components/ui/icons";
import { Dot } from "@/components/ui/marks";
import type { CodeContext } from "@/lib/ai/help";
import { edges, wordsIn } from "@/lib/glossary";
import { htmlToText } from "@/lib/html";
import { LeetCodeError } from "@/lib/leetcode/error";
import { topicOf } from "@/lib/library";
import { neetcodeVideo } from "@/lib/neetcode";
import { describeInput } from "@/lib/run/cases";
import { readPicture } from "@/lib/teach/picture";
import type { Problem, RunResult } from "@/lib/types";
import { PlayBox, usePlay, WordBox, type Explained } from "./play";
import { ProblemText } from "./problem-text";

export function ProblemPane({ problem, result, changed, context, onWatch }: { problem: Problem; result: RunResult | null; /** The code was changed after this result. */ changed: boolean; context: () => CodeContext; /** The video is opened, which gives the solution away. */ onWatch: () => void }) {
  const video = neetcodeVideo(problem);
  const state = usePlay(problem, context);
  // Words with a meaning of their own are there from the start. The AI adds what is particular to this problem.
  const words = useMemo<Explained[]>(() => {
    const own = (state.play?.phrases ?? []).map((p) => ({ ...p, find: p.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+") }));
    return [...wordsIn(htmlToText(problem.content)).map((w) => ({ ...w, find: edges(w.find), picture: readPicture(w.picture) })), ...own];
  }, [state.play, problem.content]);
  const phrases = useMemo(() => words.map((w) => w.find), [words]);
  const [phrase, setPhrase] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onPhrase = useCallback((i: number) => setPhrase((now) => (now === i ? null : i)), []);

  const closePhrase = useCallback(() => setPhrase(null), []);

  const getFull = async () => {
    setLoading(true);
    setError("");
    try {
      await practice.fetchProblem(problem.slug);
    } catch (e) {
      setError(e instanceof LeetCodeError ? e.message : "Couldn't load it. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <p className="mb-2 flex flex-wrap items-center justify-between gap-x-3 text-mute">
        <span>
          {problem.number && `${problem.number}, `}
          {problem.difficulty}, {topicOf(problem).toLowerCase()}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          <a href={video.url} target="_blank" rel="noreferrer" onClick={onWatch} className="flex items-center gap-1 hover:text-accent">
            {video.found ? "NeetCode video" : "Search YouTube"}
            <ArrowUpRightIcon size={16} />
          </a>
          <a href={`https://leetcode.com/problems/${problem.slug}/`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-accent">
            LeetCode
            <ArrowUpRightIcon size={16} />
          </a>
        </span>
      </p>
      <ProblemText html={problem.content} phrases={phrases} open={phrase} onPhrase={onPhrase}>
        {phrase !== null && words[phrase] && <WordBox key={phrase} word={words[phrase]} onClose={closePhrase} />}
      </ProblemText>
      {problem.source === "builtin" && (
        <p className="mt-2 text-mute">
          This is a short version.{" "}
          <button type="button" onClick={getFull} disabled={loading} className="font-medium text-accent hover:underline disabled:opacity-60">
            {loading ? "Getting the full text…" : "Get the full text from LeetCode"}
          </button>
          {error && <span role="alert" className="block text-bad">{error}</span>}
        </p>
      )}

      <PlayBox state={state} />

      {problem.cases.length > 0 && <Examples problem={problem} result={result} changed={changed} />}
    </>
  );
}

function Examples({ problem, result, changed }: { problem: Problem; result: RunResult | null; changed: boolean }) {
  return (
    <section className="mt-6">
      <h2 className="pb-2 font-semibold">
        Examples
        {changed && result && result.cases.length > 0 && <span className="font-normal text-mute">, from before your last change</span>}
      </h2>
      <ol className="font-mono text-small">
        {problem.cases.map((c, i) => {
          const r = result?.cases[i];
          return (
            <li key={i} className="grid grid-cols-[28px_minmax(0,1fr)] border-t border-line py-[9px]">
              <span>{r && r.ok !== null ? <Dot ok={r.ok} /> : <span className="text-mute">{i + 1}</span>}</span>
              <div className="grid min-w-0 gap-0.5 wrap-anywhere whitespace-pre-wrap">
                <span>{describeInput(c.input, problem.signature)}</span>
                {c.expected !== null && (
                  <span>
                    <span className="font-sans text-mute">Answer </span>
                    {c.expected}
                  </span>
                )}
                {r && r.ok !== true && (
                  <span className={r.ok === false ? "text-bad" : ""}>
                    <span className="font-sans">You gave </span>
                    {r.got || "nothing"}
                  </span>
                )}
                {r?.printed && (
                  <span className="text-mute">
                    <span className="font-sans">Printed </span>
                    {r.printed}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
