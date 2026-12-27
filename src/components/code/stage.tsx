"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { CheckIcon, EyeIcon, XIcon } from "@/components/ui/icons";
import type { Trace } from "@/lib/run/moments";
import type { Lesson, Part } from "@/lib/teach/answers";
import { changedLines } from "@/lib/teach/lines";
import { draw, isLive, type Picture as Drawings } from "@/lib/teach/picture";
import { momentFor } from "@/lib/teach/progress";
import { CloseButton, Thinking } from "./note-box";
import { Words } from "./words";
import { Picture } from "./picture";
import { Times } from "./times";
import type { LessonState } from "./use-lesson";

interface Props {
  state: LessonState;
  ai: boolean;
  /** Hints that ship with the app, for when there is no key. */
  hints: string[];
  blank: boolean;
  /** Every example passes. */
  passes: boolean;
  starter: string;
  onCheck: () => void;
  onRetry: () => void;
  onSetup: () => void;
  onSubmit: () => void;
  onSpeed: () => void;
  onStartOver: () => void;
  onLeave: () => void;
}

/** The walkthrough: the lesson beside the code, one part at a time. */
export function Stage(p: Props) {
  const { taught, done } = p.state;
  /** The part that is open, and the one it started from. Null until your code has been looked at. */
  const [place, setPlace] = useState<{ at: number; from: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Where to start is decided once, from the code as it is now.
  const ready = taught && (p.state.looked || !taught.goals);
  if (ready && !place) {
    const from = p.blank ? 0 : (done ?? 0);
    setPlace({ at: from, from });
  }

  const at = place?.at ?? -1;
  useEffect(() => {
    if (at < 0) return;
    heading.current?.focus({ preventScroll: true });
    if (box.current) box.current.scrollTop = 0;
  }, [at]);

  const parts = taught?.lesson.parts ?? [];
  const part = parts[at];
  return (
    <section aria-label="Walkthrough" ref={box} className="h-full overflow-auto border-line bg-head md:border-l max-md:border-t">
      <div className="sticky top-0 z-10 flex h-12 items-center gap-3 bg-head pr-2 pl-8 max-md:pl-gutter">
        <div aria-hidden className="flex gap-1.5">
          {(parts.length ? parts : Array.from({ length: 5 })).map((_, i) => (
            <i key={i} className={cx("h-1 w-[22px] rounded-full transition-colors", taught ? (i === at ? "bg-mark-strong" : i < at ? "bg-ok" : "bg-active") : i < p.state.written ? "bg-edge" : "bg-active")} />
          ))}
        </div>
        <span className="min-w-0 flex-1 truncate font-medium text-mute">{part ? `Part ${at + 1} of ${parts.length}, ${part.name.charAt(0).toLowerCase()}${part.name.slice(1)}` : ""}</span>
        <CloseButton what="the walkthrough" onClick={p.onLeave} className="size-8" />
      </div>
      <div className="grid max-w-[700px] grid-cols-[minmax(0,1fr)] justify-items-start gap-4 px-8 pt-10 pb-16 text-title leading-[1.55] max-md:px-gutter max-md:pt-3 max-md:pb-6">
        {!taught || !place ? (
          <Waiting {...p} />
        ) : part ? (
          <PartView
            key={at}
            {...p}
            heading={heading}
            part={part}
            before={at > 0 ? parts[at - 1].code : p.starter}
            trace={taught.trace}
            skipped={at === place.from ? place.from : 0}
            isDone={(done ?? 0) > at}
            onBack={at > 0 ? () => setPlace({ ...place, at: at - 1 }) : null}
            onNext={() => setPlace({ ...place, at: at + 1 })}
          />
        ) : (
          <End {...p} heading={heading} lesson={taught.lesson} already={place.from >= parts.length} finished={p.passes || (done ?? 0) >= parts.length} onGo={(n) => setPlace({ ...place, at: n })} />
        )}
      </div>
    </section>
  );
}

const Title = ({ children, ref }: { children: ReactNode; ref?: React.Ref<HTMLHeadingElement> }) => (
  <h2 ref={ref} tabIndex={-1} className="max-w-[30ch] text-large leading-[1.3] font-semibold text-balance outline-none max-md:text-[19px]">
    {children}
  </h2>
);

/** Before there is a lesson: it is being written, it failed, or there is nobody to write it. */
function Waiting({ state, ai, hints, onRetry, onSetup }: Props) {
  const [shown, setShown] = useState(1);
  if (state.error) {
    return (
      <>
        <Title>The lesson isn&apos;t ready</Title>
        <p role="alert">{state.error}</p>
        <Button look="primary" onClick={onRetry}>Try again</Button>
      </>
    );
  }
  if (!ai && !state.taught) {
    return (
      <>
        <Title>{hints.length ? "Some hints to start with" : "The walkthrough needs AI"}</Title>
        {hints.slice(0, shown).map((h) => <p key={h}>{h}</p>)}
        {shown < hints.length && <Button onClick={() => setShown(shown + 1)}>Another hint</Button>}
        <p className="text-mute">With an OpenRouter key, AI writes a full lesson for any problem, with pictures of its own.</p>
        <Button look={hints.length ? "plain" : "primary"} onClick={onSetup}>Add a key in Settings</Button>
      </>
    );
  }
  return (
    <>
      <Title>{state.taught ? "Looking at your code" : "Making a lesson for this problem"}</Title>
      {!state.taught && <p className="text-pretty text-mute">Its solution is tested before you see it. This can take a minute or two, and only happens the first time.</p>}
      <div role="status">
        <Thinking label={state.taught ? "Finding where to start" : state.written ? `${state.written} ${state.written === 1 ? "part" : "parts"} written` : "Working out the parts"} />
      </div>
    </>
  );
}

interface PartProps extends Props {
  heading: React.Ref<HTMLHeadingElement>;
  part: Part;
  /** The lesson's code before this part. */
  before: string;
  trace: Trace | null;
  skipped: number;
  isDone: boolean;
  onBack: (() => void) | null;
  onNext: () => void;
}

const HINTS = ["Give me a hint", "Show the shape of it", "Show the missing bit"];

/** One part: a question, then why, then your turn to write it. */
function PartView({ state, heading, part, before, trace, skipped, isDone, onBack, onNext, onCheck, blank }: PartProps) {
  const [tried, setTried] = useState<number[]>([]);
  const [hint, setHint] = useState(0);
  const right = part.options.findIndex((o) => !o.wrong);
  const answered = tried.includes(right);
  const last = tried.at(-1);
  const hints = [part.hint, part.shape, "x"].map((h, i) => ({ h, label: HINTS[i] })).filter((x) => x.h);
  const missing = changedLines(before, part.code).map((n) => part.code.split("\n")[n - 1]);
  const pad = Math.min(...missing.map((l) => l.search(/\S/)));
  const back = onBack && <Button look="quiet" onClick={onBack}>Back</Button>;

  return (
    <>
      {skipped > 0 && <p className="text-body text-mute">Your code already does the first {skipped === 1 ? "part" : `${skipped} parts`}, so this starts at the next one.</p>}
      <Title ref={heading}><Words>{part.ask}</Words></Title>
      <Film part={part} trace={trace} answered={answered} />
      <div className="grid w-full max-w-[440px] gap-2">
        {part.options.map((o, i) => {
          if (answered && i !== right) return null;
          const no = tried.includes(i) && i !== right;
          return (
            <button
              key={i}
              type="button"
              disabled={answered || no}
              onClick={() => setTried([...tried, i])}
              className={cx(
                "flex min-h-11 items-center gap-2.5 rounded-[14px] px-4 py-2 text-left font-medium transition-colors",
                answered ? "bg-ok-tint text-ok" : no ? "text-mute line-through" : "bg-control shadow-control hover:bg-hover",
              )}
            >
              {answered && <CheckIcon size={16} className="shrink-0" />}
              {no && <XIcon size={16} className="shrink-0 text-bad" />}
              <span><Words>{o.text}</Words></span>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className={cx("max-w-[62ch] text-pretty", !answered && last === undefined && "hidden")}>
        <Words>{answered ? part.why : last !== undefined ? part.options[last].wrong : ""}</Words>
      </p>
      {answered ? (
        <div className="grid w-full justify-items-start gap-3 border-t border-line pt-4">
          <h3 className="font-semibold">{isDone ? "Your code does this" : "Now write it"}</h3>
          {!isDone && <p className="max-w-[62ch] text-pretty"><Words>{part.write}</Words></p>}
          <Progress state={state} isDone={isDone} blank={blank} onCheck={onCheck} />
          {!isDone && hints.slice(0, hint).map(({ label, h }) =>
            label === HINTS[0] ? (
              <p key={label} className="max-w-[62ch] text-pretty"><Words>{h}</Words></p>
            ) : label === HINTS[1] ? (
              hint < hints.length && <Code key={label}>{h}</Code>
            ) : (
              <Code key={label}>{missing.map((l) => l.slice(pad)).join("\n")}</Code>
            ),
          )}
          <div className="flex flex-wrap gap-2">
            {isDone ? <Button look="primary" onClick={onNext}>Next</Button> : hint < hints.length && <Button onClick={() => setHint(hint + 1)}>{hints[hint].label}</Button>}
            {back}
          </div>
        </div>
      ) : (
        back
      )}
    </>
  );
}

const Code = ({ children }: { children: string }) => (
  <pre className="max-w-full overflow-x-auto rounded-[10px] bg-track px-3.5 py-2.5 font-code text-body leading-[1.6]">
    {children.split(/(_{3,})/).map((x, i) => (i % 2 ? <span key={i} className="rounded-[5px] bg-mark px-2.5 text-mark-ink">?</span> : x))}
  </pre>
);

/** Whether the code does this part yet, and how we know. */
function Progress({ state, isDone, blank, onCheck }: { state: LessonState; isDone: boolean; blank: boolean; onCheck: () => void }) {
  const runs = state.taught?.goals !== null;
  if (isDone) {
    return (
      <p role="status" className="flex items-center gap-2 font-medium">
        <CheckIcon size={16} className="text-ok" />
        {state.say ? "The AI read it, and this part is done." : "It ran, and this part works."}
      </p>
    );
  }
  const text = state.checking
    ? "Reading your code"
    : state.checkError || state.say || (!runs ? "Have it checked when you're ready." : blank ? "Your code is checked as you type." : state.broken ? "Your code doesn't run yet." : state.looked ? "Not there yet. It's checked again as you type." : "Checking");
  return (
    <div className="grid justify-items-start gap-2">
      <p role="status" className="flex max-w-[62ch] gap-2 text-mute">
        <EyeIcon size={16} className="mt-1 shrink-0" />
        <span className={cx("text-pretty", state.say && !state.checking && "text-fg")}><Words>{text}</Words></span>
      </p>
      {!blank && !state.checking && (state.looked || !runs) && !state.say && (
        <Button size="sm" onClick={onCheck}>{runs ? "I did it another way, check it" : "Check it"}</Button>
      )}
    </div>
  );
}

const MOST_FRAMES = 80;

/** The picture for a question. Once it is answered, you can watch the whole thing run. */
function Film({ part, trace, answered }: { part: Part; trace: Trace | null; answered: boolean }) {
  const { frames, start } = useMemo(() => {
    const plan = part.picture;
    if (!plan.length) return { frames: [], start: 0 };
    if (!trace || !isLive(plan)) return { frames: [draw(plan)], start: 0 };
    // Drawings that never work out, whatever the moment, don't hold up the rest.
    const most = trace.moments.reduce((n, m) => (n === plan.length ? n : Math.max(n, draw(plan, m.vars).length)), 0);
    const at = momentFor(trace, part.when, (m) => most > 0 && draw(plan, m.vars).length === most);
    const out: Drawings[] = [];
    let begin = 0;
    let last = "";
    trace.moments.forEach((m, i) => {
      if (out.length >= MOST_FRAMES && i > at) return;
      const now = draw(plan, m.vars);
      const key = JSON.stringify(now);
      if (now.length === most && key !== last) {
        out.push(now);
        last = key;
      }
      if (i === at) begin = out.length - 1;
    });
    return { frames: most ? out : [], start: Math.max(0, begin) };
  }, [part, trace]);
  const [at, setAt] = useState(start);
  const now = frames[answered ? Math.min(at, frames.length - 1) : start];
  if (!now?.length) return null;
  return (
    <div className="grid w-full gap-2">
      <Picture drawings={now} large />
      {answered && frames.length > 1 && <Times label="Watch it run" at={at} of={frames.length} onChange={setAt} />}
    </div>
  );
}

function End({ lesson, already, finished, heading, onGo, ...p }: Props & { lesson: Lesson; already: boolean; finished: boolean; heading: React.Ref<HTMLHeadingElement>; onGo: (at: number) => void }) {
  if (!finished) {
    const next = Math.min(p.state.done ?? 0, lesson.parts.length - 1);
    return (
      <>
        <Title ref={heading}>Almost there</Title>
        <p>Something changed, and your code doesn&apos;t do every part any more.</p>
        <Button look="primary" onClick={() => onGo(next)}>Go to part {next + 1}</Button>
      </>
    );
  }
  return (
    <>
      <Title ref={heading}>{already ? "Your code already does every part" : "You built it"}</Title>
      <p className="max-w-[62ch] text-pretty"><Words>{lesson.idea}</Words></p>
      <ol className="grid gap-1.5">
        {lesson.parts.map((part, i) => (
          <li key={part.name}>
            <button type="button" onClick={() => onGo(i)} className="flex items-center gap-2 rounded-md text-left text-soft hover:text-fg">
              <CheckIcon size={16} className="shrink-0 text-ok" />
              {part.name}
            </button>
          </li>
        ))}
      </ol>
      <p className="text-mute">
        {lesson.time} time and {lesson.space} memory.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button look="primary" onClick={p.onSubmit}>Submit it</Button>
        <Button onClick={p.onSpeed}>See how fast it is</Button>
        <Button look="quiet" onClick={p.onStartOver}>Write it again from memory</Button>
      </div>
    </>
  );
}
