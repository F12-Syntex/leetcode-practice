"use client";

import { Thinking, Written } from "./note-box";
import type { Answer } from "./use-help";

export function AnswerBody({ answer }: { answer: Answer }) {
  return (
    <>
      {answer.text && <Written text={answer.text} />}
      {answer.busy && !answer.text && <Thinking label="Reading your code" />}
      {answer.error && <p className="mt-1 text-bad">{answer.error}</p>}
      {answer.needsSetup && <p>This needs AI help turned on. Add your OpenRouter key once and it works on every problem.</p>}
    </>
  );
}
