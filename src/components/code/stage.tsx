"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, EyeIcon, XIcon } from "@/components/ui/icons";
import type { Build, Cost, First, Goal, Idea, PhaseId, Question, Sample, Term } from "@/lib/teach/lesson";
import { changedLines } from "@/lib/teach/lines";
import { draw, type PicturePlan } from "@/lib/teach/picture";
import type { Problem } from "@/lib/types";
import { CodeSample } from "./code-sample";
import { CloseButton, Thinking } from "./note-box";
import { Picture } from "./picture";
import { ProblemText } from "./problem-text";
import { Times } from "./times";
import type { Film, LessonState, Writing } from "./use-lesson";
import { Words } from "./words";

interface Props {
  state: LessonState;
  problem: Problem;
  ai: boolean;
  langSlug: string;
  /** Hints that ship with the app, for when there is no key. */
  hints: string[];
  blank: boolean;
  /** Every example passes. */
  passes: boolean;
  starter: string;
  onCheck: () => void;
  /** Asks for something in simpler words. `now` is what is on the page, and `wrong` is what was picked. */
  onSimpler: (at: string, now: object, wrong: string[]) => void;
  onRetry: () => void;
  onSetup: () => void;
  onSubmit: () => void;
  onSpeed: () => void;
  onStartOver: () => void;
  onLeave: () => void;
}

/** What was picked for each question, by phase, and by "phase.n" for the ones in a simpler explanation. */
type Picks = Record<string, number[]>;
interface Asking {
  picks: Picks;
  onPick: (id: string, option: number) => void;
}
const isRight = (q: Question, picked: number[] = []) => picked.some((i) => !q.options[i]?.wrong);

/** The walkthrough beside the code. Every problem goes through the same phases, and you can go to any of them. */
export function Stage(p: Props) {
  const { lesson, phases, phase, setPhase, jobs } = p.state;
  const [picks, setPicks] = useState<Picks>({});
  const box = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const here = useRef(phase);
  useEffect(() => {
    if (here.current === phase) return;
    here.current = phase;
    heading.current?.focus({ preventScroll: true });
    if (box.current) box.current.scrollTop = 0;
  }, [phase]);

  if (!p.ai && !lesson.problem && !jobs.meet.busy) return <Frame box={box} onLeave={p.onLeave}><NoAi {...p} /></Frame>;

  const at = phases.findIndex((x) => x.id === phase);
  const { name, piece } = phases[at];
  const next = phases[at + 1];
  const { goal } = lesson.problem ?? {};
  const onNext = next ? { name: next.name.toLowerCase(), go: () => setPhase(next.id) } : null;
  const onBack = at > 0 ? () => setPhase(phases[at - 1].id) : null;
  const shared = { ...p, picks, onNext, onBack, onPick: (id: string, option: number) => setPicks((all) => ({ ...all, [id]: [...(all[id] ?? []), option] })) };
  return (
    <Frame
      box={box}
      onLeave={p.onLeave}
      rail={
        <ol className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto [scrollbar-width:none]">
          {phases.map((x, i) => {
            const ready = lesson[x.id] !== undefined;
            const failed = !ready && jobs[x.piece].error !== "";
            const on = x.id === phase;
            return (
              <li key={x.id} className="shrink-0">
                <button
                  type="button"
                  aria-current={on ? "step" : undefined}
                  title={failed ? "Couldn't be made" : ready ? undefined : "Being written"}
                  onClick={() => setPhase(x.id)}
                  className={cx("flex h-8 items-center gap-1.5 rounded-full pr-3 pl-1.5 text-body whitespace-nowrap transition-colors", on ? "bg-active font-medium text-fg" : ready ? "text-soft hover:bg-hover hover:text-fg" : "text-mute hover:bg-hover", !on && "@max-3xl:pr-1.5")}
                >
                  <span aria-hidden className={cx("grid size-5 place-items-center rounded-full text-small tabular-nums", on ? "bg-fg text-bg" : failed ? "bg-bad-tint text-bad" : "bg-track", !ready && !failed && "animate-pulse")}>{failed ? "!" : i + 1}</span>
                  <span className={cx(!on && "@max-3xl:sr-only")}>{x.name}</span>
                  {!ready && <span className="sr-only">{failed ? ", couldn't be made" : ", being written"}</span>}
                </button>
              </li>
            );
          })}
        </ol>
      }
      goal={goal && phase !== "words" && phase !== "problem" ? <Reminder goal={lesson.problem!} problem={p.problem} /> : null}
    >
      <h2 ref={heading} tabIndex={-1} className="sr-only">Part {at + 1} of {phases.length}, {name}</h2>
      {lesson[phase] === undefined ? <Pending {...shared} error={jobs[piece].error} busy={jobs[piece].busy || (piece === "make" && jobs.think.busy)} before={piece === "make" ? jobs.think.error : ""} name={name} onRetry={p.onRetry} /> : <Phase key={phase} {...shared} phase={phase} />}
    </Frame>
  );
}

function Frame({ box, rail, goal, onLeave, children }: { box: React.RefObject<HTMLDivElement | null>; rail?: ReactNode; goal?: ReactNode; onLeave: () => void; children: ReactNode }) {
  return (
    <section aria-label="Walkthrough" ref={box} className="@container h-full overflow-auto border-line bg-head md:border-l max-md:border-t">
      <div className="sticky top-0 z-10 bg-head">
        <div className="flex h-12 items-center gap-2 pr-2 pl-6 max-md:pl-2">
          {rail ?? <span className="flex-1" />}
          <CloseButton what="the walkthrough" onClick={onLeave} className="size-8" />
        </div>
        {goal}
      </div>
      <div className="grid max-w-[700px] grid-cols-[minmax(0,1fr)] justify-items-start gap-5 px-8 pt-5 pb-16 text-title leading-[1.55] max-md:px-gutter max-md:pt-3 max-md:pb-6">{children}</div>
    </section>
  );
}

interface Shared extends Props, Asking {
  /** The next phase, and the way back. Null at the ends. */
  onNext: { name: string; go: () => void } | null;
  onBack: (() => void) | null;
}

/** The one row of buttons under a phase: the way on, what else you can do here, and the way back. */
const Foot = ({ onNext, onBack, quiet = false, first, children }: Pick<Shared, "onNext" | "onBack"> & { /** There is something to do here before going on. */ quiet?: boolean; first?: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-wrap gap-2">
    {first}
    {onNext && !quiet && <Button look="primary" onClick={onNext.go}>Next: {onNext.name}</Button>}
    {children}
    {onNext && quiet && <Button look="quiet" onClick={onNext.go}>Next: {onNext.name}</Button>}
    {onBack && <Button look="quiet" onClick={onBack}>Back</Button>}
  </div>
);

/** What a phase shows once it is there. */
function Phase({ phase, ...p }: Shared & { phase: PhaseId }) {
  const { lesson } = p.state;
  switch (phase) {
    case "words":
      return <WordsPhase {...p} words={lesson.words!} />;
    case "problem":
      return <ProblemPhase {...p} goal={lesson.problem!} />;
    case "first":
      return <FirstPhase {...p} first={lesson.first!} />;
    case "idea":
      return <IdeaPhase {...p} idea={lesson.idea!} />;
    case "film":
      return <FilmPhase {...p} film={lesson.film!} />;
    case "write":
      return <WritePhase {...p} writing={lesson.write!} />;
    case "cost":
      return <CostPhase {...p} cost={lesson.cost!} />;
  }
}

/** What you are trying to do. It opens into the example and the whole problem. */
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

const Title = ({ children }: { children: ReactNode }) => (
  <h3 className="max-w-[34ch] text-large leading-[1.3] font-semibold text-balance max-md:text-[19px]">{children}</h3>
);
const Say = ({ children }: { children: string }) => <p className="max-w-[62ch] text-pretty"><Words>{children}</Words></p>;
const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid w-full justify-items-start gap-2.5">
    <h4 className="font-semibold">{title}</h4>
    {children}
  </section>
);

/** Each word the problem leans on, with one that is and one that isn't. */
function WordsPhase({ words, ...p }: Shared & { words: Term[] }) {
  const { busy } = p.state.jobs.meet;
  return (
    <>
      <Title>{words.length === 1 && !busy ? "One word to know first" : "Words to know first"}</Title>
      {words.map((w) => (
        <section key={w.word} className="grid w-full gap-3">
          <div className="max-w-[62ch] text-pretty">
            <h4 className="font-semibold">{w.word}</h4>
            <Say>{w.means}</Say>
          </div>
          {(w.yes || w.no) && (
            <div className="grid gap-x-8 gap-y-4 @xl:grid-cols-2">
              {w.yes && <Example sample={w.yes} label={w.yes.say && w.no ? "Yes" : ""} />}
              {w.no && <Example sample={w.no} label="No" />}
            </div>
          )}
        </section>
      ))}
      {busy && p.state.lesson.problem === undefined && <div role="status"><Thinking label="Looking for other words to explain" /></div>}
      {busy ? <Foot {...p} /> : <Help {...p} at="words" now={words} q={null} />}
    </>
  );
}

const Example = ({ sample, label }: { sample: Sample; label: "Yes" | "No" | "" }) => (
  <div className="grid content-start gap-2">
    {sample.say && (
      <p className="flex gap-2 text-pretty">
        {label && (label === "Yes" ? <CheckIcon size={16} aria-label="Yes" className="mt-1 shrink-0 text-ok" /> : <XIcon size={16} aria-label="No" className="mt-1 shrink-0 text-bad" />)}
        <span><Words>{sample.say}</Words></span>
      </p>
    )}
    <Still plan={sample.picture} large={false} />
  </div>
);

/** The problem in plain words, and the example done by hand. */
function ProblemPhase({ goal, ...p }: Shared & { goal: Goal }) {
  return (
    <>
      <Title><Words>{goal.goal}</Words></Title>
      <InAndOut goal={goal} large />
      <Block title="Doing it by hand">
        <ol className="grid w-full gap-4">
          {goal.hand.map((h, i) => (
            <li key={i} className="grid grid-cols-[24px_minmax(0,1fr)] gap-x-2">
              <span className="text-mute tabular-nums">{i + 1}</span>
              <div className="grid gap-2">
                <Say>{h.say}</Say>
                <Still plan={h.picture} large={false} />
              </div>
            </li>
          ))}
        </ol>
      </Block>
      <Help {...p} at="problem" now={goal} q={goal.check} />
    </>
  );
}

const Big = ({ children }: { children: string }) => <span className="rounded-full bg-track px-3 py-0.5 font-mono font-medium">{children}</span>;

function FirstPhase({ first, ...p }: Shared & { first: First }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Title><Words>{first.name}</Words></Title>
      <Say>{first.how}</Say>
      <Still plan={first.picture} />
      <Block title="What it costs">
        <p className="max-w-[62ch] text-pretty"><Big>{first.time}</Big> <Words>{first.slow}</Words></p>
      </Block>
      {shown && <CodeSample code={first.code} langSlug={p.langSlug} />}
      {first.code && <Button onClick={() => setShown(!shown)}>{shown ? "Hide the code" : "See the code"}</Button>}
      <Help {...p} at="first" now={{ ...first, code: undefined }} q={null} />
    </>
  );
}

function IdeaPhase({ idea, ...p }: Shared & { idea: Idea }) {
  return (
    <>
      <Title><Words>{idea.title}</Words></Title>
      <Say>{idea.notice}</Say>
      <Still plan={idea.picture} />
      <Say>{idea.use}</Say>
      {idea.terms.length > 0 && (
        <Block title="What it uses">
          <dl className="grid gap-2">
            {idea.terms.map((t) => (
              <div key={t.word} className="max-w-[62ch] text-pretty">
                <dt className="inline font-medium">{t.word}: </dt>
                <dd className="inline text-soft"><Words>{t.means}</Words></dd>
              </div>
            ))}
          </dl>
        </Block>
      )}
      <Help {...p} at="idea" now={idea} q={idea.check} />
    </>
  );
}

/** The solution running on the example, one moment at a time. */
function FilmPhase({ film, ...p }: Shared & { film: Film }) {
  const [at, setAt] = useState(0);
  const { frames } = film;
  const now = frames[at];
  return (
    <>
      <div className="grid gap-1">
        <Title>The idea at work</Title>
        <p className="font-mono text-body wrap-anywhere text-mute">{film.input}</p>
      </div>
      <p aria-live="polite" className="min-h-[3.1em] max-w-[62ch] text-pretty"><Words>{now.say}</Words></p>
      <Picture drawings={now.drawings} large />
      <div className="flex w-full items-center gap-1.5">
        <IconButton label="Back one" disabled={at === 0} onClick={() => setAt(at - 1)}><CaretLeftIcon size={16} /></IconButton>
        <IconButton label="On one" disabled={at === frames.length - 1} onClick={() => setAt(at + 1)}><CaretRightIcon size={16} /></IconButton>
        <div className="flex-1"><Times label="Step" at={at} of={frames.length} onChange={setAt} /></div>
      </div>
      <Foot {...p} />
    </>
  );
}

const HINTS = ["Give me a hint", "Show the shape of it", "Show the missing bit"];

/** The solution in pieces, and you write each one. */
function WritePhase({ writing: { parts, goals }, ...p }: Shared & { writing: Writing }) {
  const { state, starter, blank } = p;
  const done = Math.min(state.done ?? 0, parts.length);
  const at = Math.min(state.part, parts.length - 1);
  // Carry on after what your code already does, once that is known.
  const [placed, setPlaced] = useState(false);
  if (!placed && state.done !== null) {
    setPlaced(true);
    if (!blank && done > at) state.setPart(Math.min(done, parts.length - 1));
  }
  const build = parts[at];
  const isDone = done > at;
  /** Nothing the code holds shows that this piece works. The next one will. */
  const alone = goals !== null && goals[at] === null && at < parts.length - 1;
  return (
    <>
      {parts.length > 1 && (
        <ol className="flex flex-wrap gap-1.5">
          {parts.map((x, i) => (
            <li key={i}>
              <button type="button" aria-current={i === at ? "step" : undefined} onClick={() => state.setPart(i)} className={cx("flex h-7 items-center gap-1.5 rounded-full px-2.5 text-body", i === at ? "bg-active font-medium" : "text-mute hover:bg-hover hover:text-fg")}>
                {i < done && <CheckIcon size={13} aria-label="Done" className="text-ok" />}
                {x.name}
              </button>
            </li>
          ))}
        </ol>
      )}
      <PartView key={at} {...p} build={build} before={parts[at - 1]?.code ?? starter} isDone={isDone} alone={alone} />
      <Help {...p} at={`write.${at}`} now={{ ...build, code: undefined }} q={null} quiet={done < parts.length} first={(isDone || alone) && at < parts.length - 1 && <Button look="primary" onClick={() => state.setPart(at + 1)}>Next piece</Button>} />
    </>
  );
}

function PartView({ build, before, isDone, alone, state, blank, onCheck }: Shared & { build: Build; alone: boolean; /** The lesson's code before this part. */ before: string; isDone: boolean }) {
  const [hint, setHint] = useState(0);
  const hints = [build.hint, build.shape, "x"].map((h, i) => ({ h, label: HINTS[i] })).filter((x) => x.h);
  const missing = changedLines(before, build.code).map((n) => build.code.split("\n")[n - 1]);
  const pad = Math.min(...missing.map((l) => l.search(/\S/)));
  return (
    <>
      <Title><Words>{build.name}</Words></Title>
      {build.why && <Say>{build.why}</Say>}
      <Block title={isDone ? "Your code does this" : "Now write it"}>
        {!isDone && <Say>{build.write}</Say>}
        {alone && !isDone && !state.broken && !state.say ? <p className="text-mute">This piece is checked together with the next one.</p> : <Progress state={state} isDone={isDone} blank={blank} onCheck={onCheck} />}
        {!isDone && hints.slice(0, hint).map(({ label, h }) =>
          label === HINTS[0] ? <Say key={label}>{h}</Say> : label === HINTS[1] ? hint < hints.length && <Code key={label}>{h}</Code> : <Code key={label}>{missing.map((l) => l.slice(pad)).join("\n")}</Code>,
        )}
      </Block>
      {!isDone && hint < hints.length && <Button onClick={() => setHint(hint + 1)}>{hints[hint].label}</Button>}
    </>
  );
}

function CostPhase({ cost, ...p }: Shared & { cost: Cost }) {
  const { first, write } = p.state.lesson;
  const finished = p.passes || (write && (p.state.done ?? 0) >= write.parts.length);
  return (
    <>
      <Title>What it costs</Title>
      <dl className="grid gap-4">
        {([["Time", cost.time, cost.timeWhy], ["Memory", cost.space, cost.spaceWhy]] as const).map(([label, o, why]) => (
          <div key={label} className="max-w-[62ch] text-pretty">
            <dt className="mb-1 flex items-center gap-2"><span className="font-semibold">{label}</span><Big>{o}</Big></dt>
            <dd><Words>{why}</Words></dd>
          </div>
        ))}
      </dl>
      {first && first.time !== cost.time && <Say>{`The simple way took ${first.time}.`}</Say>}
      {cost.traps.length > 0 && (
        <Block title="Easy to get wrong">
          <ul className="grid gap-2">{cost.traps.map((t) => <li key={t} className="max-w-[62ch] text-pretty"><Words>{t}</Words></li>)}</ul>
        </Block>
      )}
      <Help
        {...p}
        at="cost"
        now={cost}
        q={null}
        first={finished && (
          <>
            <Button look="primary" onClick={p.onSubmit}>Submit it</Button>
            <Button onClick={p.onSpeed}>See how fast it is</Button>
            <Button onClick={p.onStartOver}>Write it again from memory</Button>
          </>
        )}
      />
    </>
  );
}

/** After the explaining: a quick question when there is one, and the same again in simpler words. */
function Help({ at, now, q, quiet, first, ...p }: Shared & { at: string; now: object; q: Question | null; quiet?: boolean; first?: ReactNode }) {
  const more = { ...p, at, q, now };
  return (
    <div className={cx("grid w-full justify-items-start gap-4", q && "border-t border-line pt-5")}>
      {q && (
        <>
          <p className="text-mute">Quick check</p>
          <Still plan={q.picture} />
          <Ask id={at} q={q} picks={p.picks} onPick={p.onPick} />
        </>
      )}
      <Simpler {...more} />
      <Foot onNext={p.onNext} onBack={p.onBack} quiet={quiet} first={first}><MoreSimply {...more} /></Foot>
    </div>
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
  at: string;
  /** What is on the page. */
  now: object;
  q: Question | null;
}
const wrongOnes = (q: Question | null, picked: number[] = []) => (q ? picked.filter((i) => q.options[i].wrong).map((i) => q.options[i].text) : []);

/** Asks for it in simpler words. */
function MoreSimply({ state, ai, at, now, q, picks, onSimpler }: SimplerProps) {
  const said = state.simpler[at]?.length ?? 0;
  if (!ai || said >= MOST_SIMPLER) return null;
  return (
    <Button onClick={() => onSimpler(at, now, wrongOnes(q, picks[at]))} disabled={state.simplifying.busy}>
      {said ? "Still not clear" : "Explain it more simply"}
    </Button>
  );
}

/** The same in simpler words, as often as it takes. After two wrong answers it comes by itself. */
function Simpler({ state, ai, at, now, q, picks, onPick, onSimpler }: SimplerProps) {
  const said = state.simpler[at] ?? [];
  const { busy, error } = state.simplifying.at === at ? state.simplifying : { busy: false, error: "" };
  const wrong = wrongOnes(q, picks[at]);
  const stuck = wrong.length > 1 && !(q && isRight(q, picks[at]));
  const ask = useRef((wrongs: string[]) => onSimpler(at, now, wrongs));
  useEffect(() => {
    ask.current = (wrongs) => onSimpler(at, now, wrongs);
  });
  const wrongs = wrong.join("\n");
  const first = ai && stuck && !said.length && !state.simplifying.busy && !error;
  useEffect(() => {
    if (first) ask.current(wrongs.split("\n"));
  }, [first, wrongs]);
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

/** A phase that is still being written, or that couldn't be. */
function Pending({ error, before, busy, name, onRetry, ...p }: Shared & { error: string; /** Why the piece this one needs couldn't be made. */ before: string; busy: boolean; name: string }) {
  const why = error || before;
  if (why && !busy) {
    return (
      <>
        <Title>This part couldn&apos;t be made</Title>
        <p role="alert" className="max-w-[62ch] text-pretty wrap-anywhere">{why}</p>
        <Foot {...p} quiet first={<Button look="primary" onClick={onRetry}>Try again</Button>} />
      </>
    );
  }
  return (
    <>
      <Title>{name}</Title>
      <div role="status"><Thinking label="This part is being written. It opens here by itself." /></div>
      <Foot {...p} quiet />
    </>
  );
}

/** There is nobody to write a lesson, so the app's own hints have to do. */
function NoAi({ hints, onSetup }: Props) {
  const [shown, setShown] = useState(1);
  return (
    <>
      <Title>{hints.length ? "Some hints to start with" : "The walkthrough needs AI"}</Title>
      {hints.slice(0, shown).map((h) => <p key={h}>{h}</p>)}
      {shown < hints.length && <Button onClick={() => setShown(shown + 1)}>Another hint</Button>}
      <p className="text-mute">With an OpenRouter key, AI explains any problem in full, with pictures of its own.</p>
      <Button look={hints.length ? "plain" : "primary"} onClick={onSetup}>Add a key in Settings</Button>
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
  const runs = state.lesson.write?.goals !== null;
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
