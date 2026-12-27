"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { practice } from "@/components/shell/app-state";
import { ArrowUpRightIcon } from "@/components/ui/icons";
import { Dot } from "@/components/ui/marks";
import type { CodeContext, HelpKind } from "@/lib/ai/help";
import { LeetCodeError } from "@/lib/leetcode/error";
import { topicOf } from "@/lib/library";
import { describeInput } from "@/lib/run/cases";
import type { Problem, RunResult } from "@/lib/types";
import { AnswerBody } from "./answer-body";
import { NoteAction, NoteBox } from "./note-box";
import { ProblemText } from "./problem-text";
import { useHelp } from "./use-help";

export function ProblemPane({ problem, result, context }: { problem: Problem; result: RunResult | null; context: () => CodeContext }) {
  const router = useRouter();
  const { answer, ask, close } = useHelp(problem.slug);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
  const button = (kind: HelpKind, label: string) => <NoteAction onClick={() => void ask(kind, 1, context())}>{label}</NoteAction>;

  return (
    <>
      <p className="mb-2 flex items-center justify-between gap-3 text-mute">
        <span>
          {problem.number && `${problem.number}, `}
          {problem.difficulty}, {topicOf(problem).toLowerCase()}
        </span>
        <a href={`https://leetcode.com/problems/${problem.slug}/`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-accent">
          LeetCode
          <ArrowUpRightIcon size={14} />
        </a>
      </p>
      <ProblemText html={problem.content} />
      {problem.source === "builtin" && (
        <p className="mt-2 text-mute">
          This is a short version.{" "}
          <button type="button" onClick={getFull} disabled={loading} className="font-medium text-accent hover:underline disabled:opacity-60">
            {loading ? "Getting the full text…" : "Get the full text from LeetCode"}
          </button>
          {error && <span role="alert" className="block text-bad">{error}</span>}
        </p>
      )}

      <div className="mt-3.5">
        {answer ? (
          <NoteBox
            title={answer.kind === "explain" ? "In plain words" : "Step by step"}
            actions={
              !answer.busy && (
                <>
                  {answer.needsSetup && <NoteAction onClick={() => router.push("/settings")}>Turn it on</NoteAction>}
                  {answer.error && button(answer.kind, "Try again")}
                  {answer.kind === "explain" && !answer.error && !answer.needsSetup && button("breakdown", "Break it down")}
                  <NoteAction quiet onClick={close}>Got it</NoteAction>
                </>
              )
            }
          >
            <AnswerBody answer={answer} />
          </NoteBox>
        ) : (
          <div className="flex gap-1.5">
            {button("explain", "Explain it")}
            {button("breakdown", "Break it down")}
          </div>
        )}
      </div>

      {problem.cases.length > 0 && <Examples problem={problem} result={result} />}
    </>
  );
}

function Examples({ problem, result }: { problem: Problem; result: RunResult | null }) {
  return (
    <section className="mt-6">
      <h2 className="pb-2 font-semibold">Examples</h2>
      <ol className="font-mono text-small">
        {problem.cases.map((c, i) => {
          const r = result?.cases[i];
          return (
            <li key={i} className="grid grid-cols-[28px_minmax(0,1fr)] border-t border-line py-[9px]">
              <span>{r && r.ok !== null ? <Dot ok={r.ok} /> : <span className="pl-1 text-mute">{i + 1}</span>}</span>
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
