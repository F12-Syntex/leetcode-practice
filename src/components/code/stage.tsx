"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { CaretDownIcon, CheckIcon, EyeIcon, XIcon } from "@/components/ui/icons";
import type { Trace } from "@/lib/run/moments";
import { stepAfter, builds, type Goal, type Lesson, type LessonStep, type Question } from "@/lib/teach/lesson";
import { changedLines } from "@/lib/teach/lines";
import { draw, isLive, type Picture as Drawings, type PicturePlan } from "@/lib/teach/picture";
import { momentFor } from "@/lib/teach/progress";
import type { Problem } from "@/lib/types";
import { CloseButton, Thinking } from "./note-box";
import { Words } from "./words";
import { Picture } from "./picture";
import { ProblemText } from "./problem-text";
import { Times } from "./times";
import type { LessonState } from "./use-lesson";

interface Props {
  state: LessonState;
  problem: Problem;
  ai: boolean;
  /** Hints that ship with the app, for when there is no key. */
  hints: string[];
  blank: boolean;
  /** Every example passes. */
  passes: boolean;
  starter: string;
  onCheck: () => void;
  /** Asks for a step in simpler words. `wrong` is what was picked. */
  onSimpler: (step: number, wrong: string[]) => void;
  onRetry: () => void;
  onSetup: () => void;
  onSubmit: () => void;
  onSpeed: () => void;
  onStartOver: () => void;
  onLeave: () => void;
}

/** What was picked for each question, by step, and by "step.n" for the ones in a simpler explanation. */
type Picks = Record<string, number[]>;
interface Asking {
  picks: Picks;
  onPick: (id: string, option: number) => void;
}
const isRight = (q: Question, picked: number[] = []) => picked.some((i) => !q.options[i]?.wrong);

/** The walkthrough beside the code: first what the problem asks, then the steps this problem needs. */
export function Stage(p: Props) {
  const { taught, done, goal } = p.state;
  /** 0 is the problem itself, then the steps, then the end. `far` is the furthest one seen, and `skipped` how many were passed over on the way here. */
  const [place, setPlace] = useState<{ at: number; far: number; skipped: number } | null>(null);
  const [picks, setPicks] = useState<Picks>({});
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Where to start is decided once, from the code as it is now. A new lesson opens on the problem, while the steps are still being made.
  const ready = taught && (p.state.looked || !taught.goals);
  if (!place && (ready || (goal && !taught))) {
    const at = ready && !p.blank && done ? stepAfter(taught.lesson, done) + 1 : 0;
    setPlace({ at, far: at, skipped: Math.max(0, at - 1) });
  }

  const at = place?.at ?? -1;
  useEffect(() => {
    if (at < 0) return;
    heading.current?.focus({ preventScroll: true });
    if (box.current) box.current.scrollTop = 0;
  }, [at]);

  const steps = taught?.lesson.steps ?? [];
  const step = steps[at - 1];
  const go = (to: number) => place && setPlace({ at: to, far: Math.max(place.far, to), skipped: 0 });
  /** The next step, or a later one when the code already does what comes in between. */
  const onward = () => {
    if (!place || !taught) return;
    const next = at + 1;
    const to = next <= place.far || p.blank || !done ? next : Math.max(next, stepAfter(taught.lesson, done) + 1);
    setPlace({ at: to, far: Math.max(place.far, to), skipped: to - next });
  };
  const asking: Asking = { picks, onPick: (id, option) => setPicks((all) => ({ ...all, [id]: [...(all[id] ?? []), option] })) };
  const before = steps.slice(0, Math.max(0, at - 1)).flatMap((s) => s.build ?? []);

  return (
    <section aria-label="Walkthrough" ref={box} className="h-full overflow-auto border-line bg-head md:border-l max-md:border-t">
      <div className="sticky top-0 z-10 bg-head">
        <div className="flex h-12 items-center gap-3 pr-2 pl-8 max-md:pl-gutter">
          <h2 ref={heading} tabIndex={-1} className="font-medium text-mute outline-none">
            {at === 0 ? "The problem" : step ? `Step ${at} of ${steps.length}` : ""}
          </h2>
          <div aria-hidden className="flex min-w-0 flex-1 gap-1.5">
            {at > 0 && steps.map((_, i) => <i key={i} className={cx("h-1 w-[22px] min-w-1 rounded-full transition-colors", i === at - 1 ? "bg-mark-strong" : i < at - 1 ? "bg-ok" : "bg-active")} />)}
          </div>
          <CloseButton what="the walkthrough" onClick={p.onLeave} className="size-8" />
        </div>
        {step && goal && <Reminder goal={goal} problem={p.problem} />}
      </div>
      <div className="grid max-w-[700px] grid-cols-[minmax(0,1fr)] justify-items-start gap-4 px-8 pt-6 pb-16 text-title leading-[1.55] max-md:px-gutter max-md:pt-3 max-md:pb-6">
        {!place || !goal || (at > 0 && !taught) ? (
          <Waiting {...p} />
        ) : at === 0 ? (
          <Intro {...p} {...asking} goal={goal} onNext={taught ? onward : null} />
        ) : step ? (
          <StepView
            key={at}
            {...p}
            {...asking}
            at={at}
            step={step}
            before={before.at(-1)?.code ?? p.starter}
            trace={taught!.trace}
            skipped={place.skipped}
            isDone={!!step.build && (done ?? 0) > before.length}
            onBack={() => go(at - 1)}
            onNext={onward}
          />
        ) : (
          <End {...p} lesson={taught!.lesson} already={place.skipped >= steps.length} finished={p.passes || (done ?? 0) >= builds(taught!.lesson).length} onGo={go} />
        )}
      </div>
    </section>
  );
}

/** What you are trying to do, on every step. It opens into the example and the whole problem. */
function Reminder({ goal, problem }: { goal: Goal; problem: Problem }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-line px-8 pb-2.5 max-md:px-gutter">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="group flex w-full max-w-[636px] items-start gap-2 rounded-md text-left leading-[1.5]">
        <span className="min-w-0 flex-1 text-pretty">
          <span className="text-mute">Goal: </span>
          <Words>{goal.goal}</Words>
        </span>
        <span className="flex shrink-0 items-center gap-1 text-mute group-hover:text-fg">
          {open ? "Hide" : "Problem"}
          <CaretDownIcon size={13} className={cx("transition-transform", open && "rotate-180")} />
        </span>
      </button>
      {open && (
        <div tabIndex={0} role="region" aria-label="The problem" className="mt-3 grid max-h-[46vh] gap-5 overflow-auto pb-2">
          <InAndOut goal={goal} />
          <ProblemText html={problem.content} />
        </div>
      )}
    </div>
  );
}

/** The example, as what goes in and what comes out. */
const InAndOut = ({ goal, large = false }: { goal: Goal; large?: boolean }) => (
  <dl className="grid w-full gap-4">
    {([["You get", goal.given, goal.input], ["You give back", goal.wanted, goal.output]] as const).map(([label, words, plan]) => (
      <div key={label} className="grid gap-2.5">
        <div className="max-w-[62ch] text-pretty">
          <dt className="font-semibold">{label}</dt>
          <dd><Words>{words}</Words></dd>
        </div>
        <Still plan={plan} large={large} />
      </div>
    ))}
  </dl>
);

function Still({ plan, large = true }: { plan: PicturePlan; large?: boolean }) {
  const drawings = useMemo(() => draw(plan), [plan]);
  return drawings.length > 0 && <Picture drawings={drawings} large={large} />;
}

/** The problem in plain words, before anything about solving it. */
function Intro({ goal, state, onNext, onRetry, ...p }: Props & Asking & { goal: Goal; /** Null while the steps are still being made. */ onNext: (() => void) | null }) {
  const answered = isRight(goal.check, p.picks["0"]);
  return (
    <>
      <Title><Words>{goal.goal}</Words></Title>
      <InAndOut goal={goal} large />
      <p className="max-w-[62ch] text-pretty"><Words>{goal.because}</Words></p>
      <div className="grid w-full justify-items-start gap-4 border-t border-line pt-5">
        <p className="text-mute">Try a small one</p>
        <Still plan={goal.picture} />
        <Ask id="0" q={goal.check} {...p} />
        <Simpler {...p} state={state} at={0} q={goal.check} />
        {(onNext || !answered) && (
          <div className="flex flex-wrap gap-2">
            {onNext && answered && <Button look="primary" onClick={onNext}>Start</Button>}
            {!answered && <MoreSimply {...p} state={state} at={0} q={goal.check} />}
            {onNext && !answered && <Button look="quiet" onClick={onNext}>I get it, start</Button>}
          </div>
        )}
        {onNext ? null : state.error ? (
          <>
            <p role="alert">The steps couldn&apos;t be made. {state.error}</p>
            <Button look="primary" onClick={onRetry}>Try again</Button>
          </>
        ) : (
          <div role="status"><Thinking label={state.written ? `Working out the steps, ${state.written} so far` : "Working out the steps"} /></div>
        )}
      </div>
    </>
  );
}

/** One question. A wrong answer says what would go wrong, and you pick again. */
function Ask({ id, q, picks, onPick }: Asking & { id: string; q: Question }) {
  const tried = picks[id] ?? [];
  const right = q.options.findIndex((o) => !o.wrong);
  const answered = tried.includes(right);
  const last = tried.at(-1);
  return (
    <>
      <h3 className="max-w-[46ch] font-semibold text-pretty"><Words>{q.ask}</Words></h3>
      <div className="grid w-full max-w-[440px] gap-2">
        {q.options.map((o, i) => {
          if (answered && i !== right) return null;
          const no = tried.includes(i) && i !== right;
          return (
            <button
              key={i}
              type="button"
              disabled={answered || no}
              onClick={() => onPick(id, i)}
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
      <p aria-live="polite" className={cx("max-w-[62ch] text-pretty", last === undefined && "hidden")}>
        <Words>{answered ? q.why : last !== undefined ? q.options[last].wrong : ""}</Words>
      </p>
    </>
  );
}

const MOST_SIMPLER = 3;

interface SimplerProps extends Pick<Props, "state" | "ai" | "onSimpler">, Asking {
  at: number;
  q: Question | null;
}
const wrongOnes = (q: Question | null, picked: number[] = []) => (q ? picked.filter((i) => q.options[i].wrong).map((i) => q.options[i].text) : []);

/** Asks for the step in simpler words. */
function MoreSimply({ state, ai, at, q, picks, onSimpler }: SimplerProps) {
  const said = state.simpler[at]?.length ?? 0;
  if (!ai || said >= MOST_SIMPLER) return null;
  return (
    <Button onClick={() => onSimpler(at, wrongOnes(q, picks[at]))} disabled={state.simplifying.busy}>
      {said ? "Still not clear" : "Explain it more simply"}
    </Button>
  );
}

/** The same step in simpler words, as often as it takes. After two wrong answers it comes by itself. */
function Simpler({ state, ai, at, q, picks, onPick, onSimpler }: SimplerProps) {
  const said = state.simpler[at] ?? [];
  const { busy, error } = state.simplifying.at === at ? state.simplifying : { busy: false, error: "" };
  const wrong = wrongOnes(q, picks[at]);
  const stuck = wrong.length > 1 && !(q && isRight(q, picks[at]));
  const ask = useRef(onSimpler);
  useEffect(() => {
    ask.current = onSimpler;
  });
  const wrongs = wrong.join("\n");
  const first = ai && stuck && !said.length && !state.simplifying.busy && !error;
  useEffect(() => {
    if (first) ask.current(at, wrongs.split("\n"));
  }, [first, at, wrongs]);
  if (!ai) return null;
  return (
    <>
      {said.map((s, n) => (
        <section key={n} aria-label="In simpler words" className="grid w-full justify-items-start gap-3.5 rounded-[14px] bg-note px-5 py-4">
          <p className="max-w-[60ch] text-pretty"><Words>{s.say}</Words></p>
          <Still plan={s.picture} />
          {s.question && <Ask id={`${at}.${n}`} q={s.question} picks={picks} onPick={onPick} />}
        </section>
      ))}
      {error && <p role="alert" className="text-body text-mute">{error}</p>}
      {busy && <div role="status"><Thinking label="Finding a simpler way to say it" /></div>}
    </>
  );
}

const Title = ({ children }: { children: ReactNode }) => (
  <h3 className="max-w-[34ch] text-large leading-[1.3] font-semibold text-balance max-md:text-[19px]">
    {children}
  </h3>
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
      {!state.taught && <p className="text-pretty text-mute">It starts with what the problem asks. Making it takes a minute or two, and only happens the first time.</p>}
      <div role="status">
        <Thinking label={state.taught ? "Finding where to start" : "Reading the problem"} />
      </div>
    </>
  );
}

interface StepProps extends Props, Asking {
  at: number;
  step: LessonStep;
  /** The lesson's code before this step. */
  before: string;
  trace: Trace | null;
  skipped: number;
  isDone: boolean;
  onBack: () => void;
  onNext: () => void;
}

const HINTS = ["Give me a hint", "Show the shape of it", "Show the missing bit"];

/** One step: where we are, what is needed next, a question that leads to it, and then the code when there is some to write. */
function StepView(p: StepProps) {
  const { state, at, step, before, trace, skipped, isDone, onBack, onNext, onCheck, onPick, picks, blank } = p;
  const { build, question } = step;
  const [hint, setHint] = useState(0);
  const answered = !question || isRight(question, picks[at]);
  const hints = build ? [build.hint, build.shape, "x"].map((h, i) => ({ h, label: HINTS[i] })).filter((x) => x.h) : [];
  const missing = build ? changedLines(before, build.code).map((n) => build.code.split("\n")[n - 1]) : [];
  const pad = Math.min(...missing.map((l) => l.search(/\S/)));
  const know = () => (build ? onPick(String(at), question!.options.findIndex((o) => !o.wrong)) : onNext());

  return (
    <>
      {skipped > 0 && <p className="text-body text-mute">Your code already does {at - skipped === 1 ? `the first ${skipped === 1 ? "step" : `${skipped} steps`}` : skipped === 1 ? "the step before this" : `the ${skipped} steps before this`}, so this carries on from there.</p>}
      <dl className="grid max-w-[62ch] gap-2.5 text-pretty">
        {step.sofar && (
          <div>
            <dt className="text-body text-mute">So far</dt>
            <dd><Words>{step.sofar}</Words></dd>
          </div>
        )}
        <div>
          <dt className="text-body text-mute">{step.sofar ? "Next" : "First"}</dt>
          <dd><Words>{step.next}</Words></dd>
        </div>
        {step.terms.map((t) => (
          <div key={t.word}>
            <dt className="inline font-semibold">{t.word}: </dt>
            <dd className="inline"><Words>{t.means}</Words></dd>
          </div>
        ))}
      </dl>
      <Film step={step} trace={trace} answered={answered} />
      {question && <Ask id={String(at)} q={question} picks={picks} onPick={onPick} />}
      <Simpler {...p} q={question} />
      {answered && build && (
        <div className="grid w-full justify-items-start gap-3 border-t border-line pt-4">
          <h3 className="font-semibold">{isDone ? "Your code does this" : "Now write it"}</h3>
          {!isDone && <p className="max-w-[62ch] text-pretty"><Words>{build.write}</Words></p>}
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
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {answered && (!build || isDone) && <Button look="primary" onClick={onNext}>Next</Button>}
        {answered && build && !isDone && hint < hints.length && <Button onClick={() => setHint(hint + 1)}>{hints[hint].label}</Button>}
        {!(answered && (isDone || !build)) && <MoreSimply {...p} q={question} />}
        {!answered && <Button look="quiet" onClick={know}>I know this</Button>}
        <Button look="quiet" onClick={onBack}>Back</Button>
      </div>
    </>
  );
}

const Code = ({ children }: { children: string }) => (
  <pre className="max-w-full overflow-x-auto rounded-[10px] bg-track px-3.5 py-2.5 font-code text-body leading-[1.6]">
    {children.split(/(_{3,})/).map((x, i) => (i % 2 ? <span key={i} className="rounded-[5px] bg-mark px-2.5 text-mark-ink">?</span> : x))}
  </pre>
);

/** Whether the code does this step yet, and how we know. */
function Progress({ state, isDone, blank, onCheck }: { state: LessonState; isDone: boolean; blank: boolean; onCheck: () => void }) {
  const runs = state.taught?.goals !== null;
  if (isDone) {
    return (
      <p role="status" className="flex items-center gap-2 font-medium">
        <CheckIcon size={16} className="text-ok" />
        {state.say ? "The AI read it, and this step is done." : "It ran, and this step works."}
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
function Film({ step, trace, answered }: { step: LessonStep; trace: Trace | null; answered: boolean }) {
  const { frames, start } = useMemo(() => {
    const plan = step.picture;
    if (!plan.length) return { frames: [], start: 0 };
    if (!trace || !isLive(plan)) return { frames: [draw(plan)], start: 0 };
    // Drawings that never work out, whatever the moment, don't hold up the rest.
    const most = trace.moments.reduce((n, m) => (n === plan.length ? n : Math.max(n, draw(plan, m.vars).length)), 0);
    const at = momentFor(trace, step.when, (m) => most > 0 && draw(plan, m.vars).length === most);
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
  }, [step, trace]);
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

function End({ lesson, already, finished, onGo, ...p }: Props & { lesson: Lesson; already: boolean; finished: boolean; onGo: (at: number) => void }) {
  if (!finished) {
    const next = Math.min(stepAfter(lesson, p.state.done ?? 0) + 1, lesson.steps.length);
    return (
      <>
        <Title>Almost there</Title>
        <p>Something changed, and your code doesn&apos;t do every step any more.</p>
        <Button look="primary" onClick={() => onGo(next)}>Go to step {next}</Button>
      </>
    );
  }
  return (
    <>
      <Title>{already ? "Your code already does every step" : "You built it"}</Title>
      <p className="max-w-[62ch] text-pretty"><Words>{lesson.idea}</Words></p>
      <ol className="grid gap-1.5">
        {lesson.steps.map((step, i) => (
          <li key={i}>
            <button type="button" onClick={() => onGo(i + 1)} className="flex items-center gap-2 rounded-md text-left text-soft hover:text-fg">
              <CheckIcon size={16} className="shrink-0 text-ok" />
              {step.name}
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
