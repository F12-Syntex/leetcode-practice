"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { CheckIcon } from "@/components/ui/icons";
import { ago, languageName } from "@/lib/format";
import { cut, level } from "@/lib/teach/lines";
import type { Change, Standing } from "@/lib/teach/review";
import { CodeLines } from "./code-sample";
import { linesOf } from "./code-menu";
import { CopyButton } from "./copy-button";
import { NoteAction, Thinking } from "./note-box";
import type { Reviewed } from "./use-review";
import { Words } from "./words";

interface Props {
  reviewed: Reviewed;
  now: number;
  /** How each change stands in the code that is in the editor. Null when that is other code. */
  standings: Standing[] | null;
  /** The improvement whose lines are lit up. */
  at: number;
  rewriting: boolean;
  onAt: (at: number) => void;
  onRewrite: (at: number) => void;
  /** Puts code in the editor. */
  onUse: (code: string) => void;
  onAgain: () => void;
}

const count = (code: string) => code.split("\n").filter((l) => l.trim()).length;

/** The review as something to read. The lines each part is about light up in the editor as you get to it. */
export function ReviewPane({ reviewed, now, standings, at, rewriting, onAt, onRewrite, onUse, onAgain }: Props) {
  const { attempt, review, other, ran, error } = reviewed;
  const box = useRef<HTMLDivElement>(null);
  const when = ago(attempt.submittedAt, now).toLowerCase();

  // Going through the rewrite takes the report along.
  useEffect(() => {
    if (rewriting) box.current?.querySelector(`[data-change="${at}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [rewriting, at]);

  useEffect(() => {
    const pane = box.current?.parentElement;
    if (!pane || !review || rewriting) return;
    const follow = () => {
      const most = pane.scrollHeight - pane.clientHeight;
      if (most <= 0) return;
      // The place you read moves from near the top to the bottom, so every part gets its turn.
      const line = pane.getBoundingClientRect().top + pane.clientHeight * (0.3 + 0.7 * Math.min(1, pane.scrollTop / most) ** 2);
      const parts = [...pane.querySelectorAll<HTMLElement>("[data-change]")];
      const read = parts.findLast((p) => p.getBoundingClientRect().top < line);
      onAt(Number((read ?? parts[0])?.dataset.change ?? -1));
    };
    pane.addEventListener("scroll", follow, { passive: true });
    return () => pane.removeEventListener("scroll", follow);
  }, [review, rewriting, onAt]);

  if (!review) {
    return (
      <div ref={box} className="grid justify-items-start gap-3">
        {error ? <p role="alert" className="text-pretty text-bad">{error}</p> : <Thinking label="Reading your solution, and trying out a better one" />}
        {error && <NoteAction onClick={onAgain}>Try again</NoteAction>}
      </div>
    );
  }
  const { changes, better, time, slow, good, compare } = review;
  const left = standings?.findIndex((s) => s.state === "open") ?? -1;
  return (
    <div ref={box} className="grid grid-cols-[minmax(0,1fr)]">
      <header className="pb-6">
        {when !== "today" && <p className="mb-2 text-small text-mute">Your {languageName(attempt.lang)} solution, {when}</p>}
        <h2 className="max-w-[26em] text-[19px] leading-[1.35] font-semibold text-balance"><Words>{review.verdict}</Words></h2>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
          {better && <Fact name="lines">{count(attempt.code)} to {count(better)}</Fact>}
          {time && <Fact name={slow ? "speed, and it can be faster" : "speed"} warn={slow !== ""}>{time}</Fact>}
          {changes.length > 0 && <Fact name={changes.length === 1 ? "thing to change" : "things to change"}>{changes.length}</Fact>}
        </dl>
        {slow && <p className="mt-4 text-pretty text-soft"><Words>{slow}</Words></p>}
        {changes.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
            {left >= 0 ? (
              <Button look="primary" onClick={() => onRewrite(left)}>Rewrite it in my code</Button>
            ) : standings?.every((s) => s.state === "done") ? (
              <span className="flex items-center gap-1.5 font-medium text-ok"><CheckIcon size={16} />Every change is in your code</span>
            ) : (
              <Button onClick={() => onUse(attempt.code)}>Open this solution in the editor</Button>
            )}
            <span className={cx("text-small", ran ? "text-ok" : "text-warn")}>{ran ? "The better code passes the examples" : "The better code wasn't tested, it couldn't be run"}</span>
          </div>
        )}
      </header>

      {changes.map((c, i) => (
        <Improvement key={i} change={c} index={i} on={at === i} mine={attempt.code} langSlug={attempt.lang} standing={standings?.[i] ?? null} onAt={onAt} onRewrite={onRewrite} />
      ))}

      {good.length > 0 && (
        <Part title="What you did well">
          <ul className="grid gap-1.5">
            {good.map((g) => (
              <li key={g} className="flex gap-2">
                <CheckIcon size={16} className="mt-[3px] shrink-0 text-ok" />
                <span><Words>{g}</Words></span>
              </li>
            ))}
          </ul>
        </Part>
      )}
      {compare && other && (
        <Part title={compare.pick === "other" ? "Your other solution is better" : compare.pick === "this" ? "Better than your other solution" : "About as good as your other solution"}>
          <p className="text-pretty text-soft"><Words>{compare.say}</Words></p>
          <p className="mt-3 mb-1 text-small text-mute">{languageName(other.lang)}, {ago(other.submittedAt, now).toLowerCase()}</p>
          <CodeLines code={other.code} langSlug={other.lang} label="Your other solution" />
        </Part>
      )}
      {better && (
        <Part title="All of it together">
          <div className="relative">
            <CodeLines code={better} langSlug={attempt.lang} label="The better code" />
            <CopyButton label="Copy the better code" text={() => better} className="absolute top-1 right-1" />
          </div>
          <NoteAction className="mt-2.5" onClick={() => onUse(better)}>Put it in the editor</NoteAction>
        </Part>
      )}
    </div>
  );
}

const Fact = ({ name, warn, children }: { name: string; warn?: boolean; children: ReactNode }) => (
  <div className="flex flex-col-reverse">
    <dt className="text-small text-mute">{name}</dt>
    <dd className={cx("text-title font-semibold tabular-nums", warn && "text-warn")}>{children}</dd>
  </div>
);

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-line py-5">
    <h3 className="mb-2.5 text-[15px] font-semibold">{title}</h3>
    {children}
  </section>
);

interface ImprovementProps {
  change: Change;
  index: number;
  on: boolean;
  mine: string;
  langSlug: string;
  standing: Standing | null;
  onAt: (at: number) => void;
  onRewrite: (at: number) => void;
}

/** One improvement: why, your lines, and what takes their place. */
function Improvement({ change: { title, why, edits }, index, on, mine, langSlug, standing, onAt, onRewrite }: ImprovementProps) {
  const main = edits.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  const more = edits.length - 1;
  // Places that are apart in the code don't read as one piece here either.
  const join = (parts: string[]) => parts.map((p) => level(p).trim().replace(/\n(\s*\n)+/g, "\n")).filter(Boolean).join("\n…\n");
  const yours = join(edits.map((e) => cut(mine, e.from, e.to)));
  const next = join(edits.map((e) => e.code));
  return (
    <section data-change={index} onClick={() => onAt(index)} onFocus={() => onAt(index)} className="border-t border-line py-5">
      <p className={cx("text-small tabular-nums transition-colors", on ? "text-warn" : "text-mute")}>
        {index + 1}, {linesOf(main).toLowerCase()}{more > 0 && ` and ${more} other ${more === 1 ? "place" : "places"}`}
      </p>
      <h3 className="mt-0.5 text-[15px] font-semibold text-pretty"><Words>{title}</Words></h3>
      <p className="mt-0.5 text-pretty text-soft"><Words>{why}</Words></p>
      <p className="mt-3 mb-1 text-small text-mute">Yours</p>
      <CodeLines code={yours} langSlug={langSlug} label="Your lines" />
      <p className="mt-3 mb-1 text-small text-mute">{next ? "Better" : "Better without them"}</p>
      {next && <CodeLines code={next} langSlug={langSlug} label="Better" />}
      {standing?.state === "open" && <NoteAction className="mt-3" onClick={() => onRewrite(index)}>Show it in my code</NoteAction>}
      {standing?.state === "done" && <p className="mt-3 flex items-center gap-1.5 text-small font-medium text-ok"><CheckIcon size={14} />In your code</p>}
      {standing?.state === "lost" && <p className="mt-3 text-small text-mute">You changed these lines yourself since.</p>}
    </section>
  );
}
