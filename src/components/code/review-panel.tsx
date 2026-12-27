"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { CaretRightIcon, CheckIcon, TimerIcon } from "@/components/ui/icons";
import { ago, languageName } from "@/lib/format";
import type { Change } from "@/lib/teach/answers";
import { CodeLines } from "./code-sample";
import { CopyButton } from "./copy-button";
import { CloseButton, NoteAction, Thinking } from "./note-box";
import type { Reviewed } from "./use-review";
import { Words } from "./words";

interface Props {
  reviewed: Reviewed;
  now: number;
  onClose: () => void;
  onAgain: () => void;
  onUse: (code: string) => void;
}

/** Takes away the indent that every line has. */
function level(code: string) {
  const lines = code.split("\n");
  const least = Math.min(...lines.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length));
  return Number.isFinite(least) ? lines.map((l) => l.slice(least)).join("\n") : code;
}

const Heading = ({ children }: { children: ReactNode }) => <h4 className="font-semibold">{children}</h4>;

/** What could be better about a solution that works: the verdict, each change beside your own lines, then the better code. */
export function ReviewPanel({ reviewed, now, onClose, onAgain, onUse }: Props) {
  const { attempt, review, other, ran, error } = reviewed;
  const box = useRef<HTMLElement>(null);
  const ready = review !== null;
  /** You scrolled or typed while it was being written, so it leaves you where you are. */
  const moved = useRef(false);
  useEffect(() => {
    const move = () => (moved.current = true);
    const kinds = ["wheel", "touchmove", "keydown"];
    kinds.forEach((k) => addEventListener(k, move, { passive: true }));
    return () => kinds.forEach((k) => removeEventListener(k, move));
  }, []);
  // It opens to its full height below what was on screen, so it moves up.
  useEffect(() => {
    if (ready && moved.current) return;
    const frame = requestAnimationFrame(() => box.current?.scrollIntoView({ block: ready ? "start" : "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  const when = ago(attempt.submittedAt, now).toLowerCase();
  const title = when === "today" ? "Review of your solution" : `Review of your ${languageName(attempt.lang)} solution from ${when}`;
  return (
    <section ref={box} aria-label={title} className="@container scroll-mt-2 my-3 mr-4 ml-0.5 max-w-[960px] overflow-hidden rounded-pop bg-pop font-sans text-body leading-[1.55] whitespace-normal shadow-float">
      <header className="flex items-center gap-2 border-b border-line bg-note py-1.5 pr-2 pl-4">
        <h3 className="min-w-0 flex-1 truncate font-semibold">{title}</h3>
        <CloseButton what="review" onClick={onClose} />
      </header>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 px-4 pt-3.5 pb-4">
        {error ? (
          <>
            <p role="alert" className="text-bad">{error}</p>
            <NoteAction className="justify-self-start" onClick={onAgain}>Try again</NoteAction>
          </>
        ) : !review ? (
          <Thinking label="Reading your solution, and trying out a better one" />
        ) : (
          <>
            <div role="status" className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
              <p className="max-w-[60ch] text-title font-semibold text-pretty"><Words>{review.verdict}</Words></p>
              {review.slow && (
                <p className="flex max-w-[72ch] gap-2 text-pretty text-warn">
                  <TimerIcon size={16} className="mt-[3px] shrink-0" />
                  <span><Words>{review.slow}</Words></span>
                </p>
              )}
            </div>

            {review.good.length > 0 && (
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1">
                <Heading>What&apos;s good</Heading>
                <ul className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-0.5">
                  {review.good.map((g) => (
                    <li key={g} className="flex gap-2 text-soft">
                      <CheckIcon size={16} className="mt-[3px] shrink-0 text-ok" />
                      <span><Words>{g}</Words></span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {review.changes.length > 0 && (
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
                <Heading>What to improve</Heading>
                <ol className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
                  {review.changes.map((c, i) => <ChangeRow key={i} change={c} at={i} mine={attempt.code} langSlug={attempt.lang} />)}
                </ol>
              </div>
            )}

            {review.better && (
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
                <div className="flex flex-wrap items-baseline gap-x-3">
                  <Heading>The better code</Heading>
                  <span className={cx("text-small", ran ? "text-ok" : "text-warn")}>
                    {ran ? "Passes the examples" : "Not tested yet, because it couldn't be run"}
                  </span>
                </div>
                <div className="relative">
                  <CodeLines code={review.better} langSlug={attempt.lang} label="The better code" colors={colorsOf(review.changes)} />
                  <CopyButton label="Copy the better code" text={() => review.better} className="absolute top-1 right-1" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <NoteAction onClick={() => onUse(review.better)}>Put it in the editor</NoteAction>
                  <span className="text-small text-mute">Or type it yourself, which helps it stick. Undo brings yours back.</span>
                </div>
              </div>
            )}

            {review.compare && other && (
              <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5 border-t border-line pt-4">
                <Heading>
                  {review.compare.pick === "other" ? "Your other solution is better" : review.compare.pick === "this" ? "It beats your other solution" : "Your other solution is about as good"}
                </Heading>
                <p className="max-w-[72ch] text-pretty text-soft"><Words>{review.compare.say}</Words></p>
                <details className="group/other mt-1">
                  <summary className="flex w-max cursor-pointer list-none items-center gap-1.5 text-mute hover:text-fg [&::-webkit-details-marker]:hidden">
                    <CaretRightIcon size={14} className="transition-transform group-open/other:rotate-90" />
                    {languageName(other.lang)}, {ago(other.submittedAt, now).toLowerCase()}
                  </summary>
                  <div className="mt-2"><CodeLines code={other.code} langSlug={other.lang} label="Your other solution" /></div>
                </details>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** The better code's lines, each in the colour of the change that made it. */
function colorsOf(changes: Change[]) {
  const colors: number[] = [];
  changes.forEach((c, i) => c.lines.forEach((n) => (colors[n - 1] ||= i + 1)));
  return Array.from(colors, (c) => c ?? 0);
}

/** One change: why, then your lines and what takes their place, side by side when there is room. */
function ChangeRow({ change: c, at, mine, langSlug }: { change: Change; at: number; mine: string; langSlug: string }) {
  const color = at + 1;
  const fill = (code: string) => Array.from({ length: code.split("\n").length }, () => color);
  const yours = level(mine.split("\n").slice(c.from - 1, c.to).join("\n"));
  const better = level(c.code);
  return (
    <li data-step={color} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2">
      <div className="flex gap-2">
        <span aria-hidden className="cm-number mt-[2px] grid size-[18px] shrink-0 place-items-center rounded-full text-tiny font-semibold tabular-nums">{color}</span>
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] max-w-[72ch] gap-0.5">
          <h5 className="font-semibold"><Words>{c.title}</Words></h5>
          <p className="text-pretty text-soft"><Words>{c.why}</Words></p>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-2 pl-[26px] @[620px]:grid-cols-[repeat(2,minmax(0,1fr))]">
        <Side name="Yours"><CodeLines code={yours} langSlug={langSlug} label={`Your lines ${c.from} to ${c.to}`} first={c.from} colors={fill(yours)} /></Side>
        <Side name="Better">
          {better ? (
            <CodeLines code={better} langSlug={langSlug} label={`Better: ${c.title}`} first={c.lines[0] ?? 1} colors={fill(better)} />
          ) : (
            <p className="rounded-[9px] border border-dashed border-line px-3 py-2 text-mute">Nothing. {c.from === c.to ? "This line can" : "These lines can"} go.</p>
          )}
        </Side>
      </div>
    </li>
  );
}

const Side = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="grid min-w-0 gap-1">
    <span className="text-small text-mute">{name}</span>
    {children}
  </div>
);
