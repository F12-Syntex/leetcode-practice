"use client";

import type { HelpKind } from "@/lib/ai/help";
import { redo } from "@/lib/format";
import type { Listed } from "@/lib/roadmap";
import { AnswerNote } from "./answer-note";
import type { NotePlace } from "./editor";
import { NoteAction, NoteBox, Thinking } from "./note-box";
import type { AutoNote } from "./use-auto-note";
import type { CheckNote } from "./use-check";
import type { Answer } from "./use-help";

interface Props {
  check: CheckNote | null;
  answer: Answer | null;
  ai: boolean;
  autoNote: AutoNote;
  dueIn: number | null;
  next: Listed | null;
  onShowFix: () => void;
  onUndoFix: (before: string) => void;
  onAsk: (kind: HelpKind) => void;
  onStep: (step: number) => void;
  onSimplify: () => void;
  onReadNote: () => void;
  onUndoNote: (before: string) => void;
  onKeep: (text: string) => void;
  onNext: () => void;
  onSetup: () => void;
  onClose: () => void;
}

const TITLES: Record<HelpKind, (line: number) => string> = {
  explain: () => "What it asks",
  breakdown: () => "Step by step",
  hint: () => "Hint",
  line: (n) => `Line ${n}`,
  cost: () => "How fast this is",
  review: () => "Your solution",
  trace: () => "What your code did",
  simpler: () => "In simpler words",
  note: () => "Your note",
};

const Pre = ({ children }: { children: string }) => <pre className="mt-1 max-h-44 overflow-auto font-mono text-small whitespace-pre-wrap">{children}</pre>;

/** Where the note goes. A fix that went in is no longer a mistake, so its line isn't marked. */
export function notePlace(check: CheckNote | null, answer: Answer | null): NotePlace | null {
  // Going through the code by hand belongs where the mistake is.
  if (answer?.kind === "trace" && check?.kind === "failed") return { line: check.line ?? "end", bad: check.line !== null };
  if (answer) return { line: answer.kind === "line" || answer.kind === "hint" ? answer.line : "end", bad: false };
  if (!check) return null;
  if (check.kind !== "stopped" && check.kind !== "failed") return { line: "end", bad: false };
  const fixed = check.kind === "failed" && check.before !== null && !check.stale;
  return { line: check.line ?? "end", bad: check.line !== null && !fixed };
}

/** The one note in the editor: what a check found, or the answer to a question. Never both. */
export function EditorNote(p: Props) {
  const close = (
    <NoteAction quiet onClick={p.onClose}>
      Got it
    </NoteAction>
  );

  if (p.answer) {
    const { answer } = p;
    return (
      <AnswerNote
        key={answer.kind}
        answer={answer}
        title={TITLES[answer.kind](answer.line)}
        onAsk={p.onAsk}
        onStep={p.onStep}
        onSimplify={p.onSimplify}
        onSetup={p.onSetup}
        onClose={p.onClose}
        more={
          <>
            {answer.kind === "hint" && <NoteAction onClick={() => p.onAsk("hint")}>Another hint</NoteAction>}
            {answer.kind === "review" && <NoteAction onClick={() => p.onKeep(answer.text)}>Add to my note</NoteAction>}
          </>
        }
      />
    );
  }

  const { check } = p;
  if (!check) return null;

  if (check.kind === "stopped") {
    return (
        <NoteBox title={check.title} tone="bad" actions={close}>
          {check.detail && <Pre>{check.detail}</Pre>}
        </NoteBox>
);
  }

  if (check.kind === "waiting") {
    return (
        <NoteBox title="LeetCode is still checking it." actions={close}>
          <p>The try is saved. Press Sync on the Tries screen later to collect the verdict.</p>
        </NoteBox>
);
  }

  if (check.kind === "solved") {
    const { attempt } = check;
    const speed = [attempt.runtime, attempt.memory].filter(Boolean).join(" and ");
    return (
        <NoteBox
          title={attempt.checkedBy === "leetcode" ? "Accepted by LeetCode." : "It passes the examples."}
          tone="good"
          actions={
            <>
              <NoteAction onClick={() => p.onAsk("review")}>{p.ai ? "Review my solution" : "How it works"}</NoteAction>
              {p.next && <NoteAction onClick={p.onNext}>Next: {p.next.title}</NoteAction>}
              {close}
            </>
          }
        >
          <p>
            {speed && `It took ${speed}. `}
            {p.dueIn !== null && p.dueIn > 0 && `Do it again ${redo(p.dueIn).toLowerCase()}.`}
          </p>
          <NoteStatus note={p.autoNote} onRead={p.onReadNote} onUndo={p.onUndoNote} />
          {attempt.unsent && <p className="text-mute">Saved here only. {attempt.unsent.replace(/\.?$/, ".")}</p>}
        </NoteBox>
);
  }

  const { bug, before, stale } = check;
  const shown = before !== null;
  return (
      <NoteBox
        title={shown && !stale ? "Here's one way to fix it." : check.title}
        tone={shown && !stale ? "plain" : "bad"}
        actions={
          <>
            {p.ai && !shown && !check.looking && <NoteAction onClick={() => p.onAsk("trace")}>Walk me through it</NoteAction>}
            {bug && !shown && <NoteAction onClick={p.onShowFix}>Show the fix</NoteAction>}
            {shown && !stale && <NoteAction onClick={() => p.onUndoFix(before)}>Undo</NoteAction>}
            {!bug && !check.looking && <NoteAction onClick={() => p.onAsk("hint")}>Give me a hint</NoteAction>}
            {close}
          </>
        }
      >
        {!shown && check.detail && <Pre>{check.detail}</Pre>}
        {check.looking && <Thinking label="Looking for the line that caused it" />}
        {bug && !shown && <p>{bug.question}</p>}
        {bug && shown && (
          <>
            {stale && <Pre>{bug.fix.code}</Pre>}
            <p>{bug.fix.why}</p>
            {stale && <p className="text-mute">Your code changed since you submitted it, so this isn&apos;t put in for you.</p>}
          </>
        )}
        {check.error && <p className="text-mute">{check.error}</p>}
      </NoteBox>
);
}

/** How the note that writes itself is doing. */
function NoteStatus({ note, onRead, onUndo }: { note: AutoNote; onRead: () => void; onUndo: (before: string) => void }) {
  if (note.state === "idle") return null;
  if (note.state === "writing") return <Thinking label="Writing your note" />;
  if (note.state === "failed") return <p className="text-mute">Your note wasn&apos;t written. {note.error}</p>;
  if (note.state === "kept") return <p className="text-mute">You changed the note from last time, so it stays as it is.</p>;
  return (
    <p>
      Your note is written.{" "}
      <TextButton onClick={onRead}>Read it</TextButton> or <TextButton onClick={() => onUndo(note.before)}>undo</TextButton>.
    </p>
  );
}

const TextButton = (props: { onClick: () => void; children: string }) => <button type="button" className="font-medium text-accent hover:underline" {...props} />;
