"use client";

import type { ReactNode } from "react";
import { STEPPED, type HelpKind } from "@/lib/ai/help";
import { toSteps } from "@/lib/ai/steps";
import { NoteAction, NoteBox, Thinking, Written } from "./note-box";
import type { Answer } from "./use-help";

interface Props {
  answer: Answer;
  title: string;
  onAsk: (kind: HelpKind) => void;
  onStep: (step: number) => void;
  onSimplify: () => void;
  onSetup: () => void;
  onClose: () => void;
  /** What else can be done once the whole answer is there. */
  more?: ReactNode;
}

/** An answer, one small step at a time when it has more than one. */
export function AnswerNote({ answer, title, onAsk, onStep, onSimplify, onSetup, onClose, more }: Props) {
  const { kind, text, busy, error, needsSetup, simplifying } = answer;
  const steps = STEPPED[kind] ? toSteps(text) : text ? [{ title: "", text }] : [];
  const at = Math.min(answer.step, Math.max(0, steps.length - 1));
  const step = steps[at];
  const last = at === steps.length - 1;
  const many = steps.length > 1 || (STEPPED[kind] && busy);

  return (
    <NoteBox
      title={step?.title || title}
      aside={step && many && (busy ? `Step ${at + 1}` : `Step ${at + 1} of ${steps.length}`)}
      actions={
        (step || !busy) && (
          <>
            {step && many && (
              // One button for both, so the keyboard stays where it is at the last step.
              <NoteAction onClick={() => onStep(last ? 0 : at + 1)} disabled={last && busy}>
                {last && !busy ? "Start again" : "Next step"}
              </NoteAction>
            )}
            {at > 0 && <NoteAction onClick={() => onStep(at - 1)}>Back</NoteAction>}
            {!busy && error && !simplifying && <NoteAction onClick={() => onAsk(kind)}>Try again</NoteAction>}
            {!busy && step && last && !error && more}
            {!busy && step && answer.live && (
              <NoteAction onClick={onSimplify} disabled={simplifying}>
                {simplifying ? "Making it simpler" : "Say it simpler"}
              </NoteAction>
            )}
            {needsSetup && <NoteAction onClick={onSetup}>Turn it on</NoteAction>}
            <NoteAction quiet onClick={onClose}>
              Got it
            </NoteAction>
          </>
        )
      }
    >
      {step?.text && <Written text={step.text} />}
      {busy && !step?.text && <Thinking label="Reading your code" />}
      {error && <p className="mt-1 text-bad">{error}</p>}
      {needsSetup && <p>This needs AI help turned on. Add your OpenRouter key once and it works on every problem.</p>}
    </NoteBox>
  );
}
