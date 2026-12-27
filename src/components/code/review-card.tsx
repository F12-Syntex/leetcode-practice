"use client";

import { useEffect, useRef } from "react";
import { IconButton } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { CaretLeftIcon, CheckIcon, TimerIcon } from "@/components/ui/icons";
import { TabList, TabPanel, Tabs } from "@/components/ui/tabs";
import { ago, languageName } from "@/lib/format";
import type { Change } from "@/lib/teach/answers";
import { CodeLines } from "./code-sample";
import { CopyButton } from "./copy-button";
import { CloseButton, NoteAction, Thinking } from "./note-box";
import type { Reviewed, View } from "./use-review";
import { Words } from "./words";

interface Props {
  reviewed: Reviewed;
  /** The colour its lines have in the editor. Zero when it isn't about lines that are there. */
  color: number;
  at: number;
  view: View;
  now: number;
  onAt: (at: number) => void;
  onView: (view: View) => void;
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

/** What could be better about a solution that works, beside the lines it is about, one thing at a time. */
export function ReviewCard({ reviewed, color, at, view, now, onAt, onView, onClose, onAgain, onUse }: Props) {
  const { attempt, inEditor, review, other, ran, error } = reviewed;
  const box = useRef<HTMLElement>(null);
  const ready = review !== null;
  // Among the lines it has to be scrolled to. Beside them it places itself.
  useEffect(() => {
    if (box.current?.closest(".cm-margin")) return;
    const timer = setTimeout(() => box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 80);
    return () => clearTimeout(timer);
  }, [ready, at, view]);
  const when = ago(attempt.submittedAt, now).toLowerCase();
  const title = when === "today" ? "Review" : `Review of your ${languageName(attempt.lang)} solution, ${when}`;
  const tabs = !review ? [] : [
    ...(review.changes.length ? [{ value: "improve", label: "Improve" }, { value: "code", label: "Full code" }] : []),
    ...(review.good.length ? [{ value: "good", label: "Good" }] : []),
    ...(review.compare && other ? [{ value: "compare", label: "Compare" }] : []),
  ];
  const change = review?.changes[at];
  return (
    <section
      ref={box}
      aria-label={title}
      data-still
      data-step={color || undefined}
      className={cx("cm-review grid grid-cols-[minmax(0,1fr)] gap-2.5 px-3.5 pt-1.5 pb-3 font-sans text-body leading-[1.5] whitespace-normal", color ? "cm-card rounded-r-[10px]" : "rounded-[10px] bg-note shadow-[inset_0_0_0_1px_var(--app-line)]")}
    >
      <header className="flex items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate text-small text-mute" title={title}>{title}</h3>
        <CloseButton what="review" onClick={onClose} className="-mr-2" />
      </header>
      {error ? (
        <>
          <p role="alert" className="text-bad">{error}</p>
          <NoteAction className="justify-self-start" onClick={onAgain}>Try again</NoteAction>
        </>
      ) : !review ? (
        <Thinking label="Reading your solution, and trying out a better one" />
      ) : (
        <>
          <p role="status" className="-mt-1.5 font-semibold text-pretty"><Words>{review.verdict}</Words></p>
          {review.slow && (
            <p className="flex gap-2 text-pretty text-warn">
              <TimerIcon size={16} className="mt-[3px] shrink-0" />
              <span><Words>{review.slow}</Words></span>
            </p>
          )}
          {tabs.length > 0 && (
            <Tabs value={view} onValueChange={(v) => onView(v as View)} className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
              {tabs.length > 1 && <TabList still label="Parts of the review" tabs={tabs} />}
              <TabPanel value="improve" className="outline-none">
                {change && (
                  <Improve
                    change={change}
                    at={at}
                    of={review.changes.length}
                    langSlug={attempt.lang}
                    yours={inEditor ? "" : attempt.code.split("\n").slice(change.from - 1, change.to).join("\n")}
                    onAt={onAt}
                    onDone={() => onView("code")}
                  />
                )}
              </TabPanel>
              <TabPanel value="code" className="grid grid-cols-[minmax(0,1fr)] gap-2 outline-none">
                <div className="relative">
                  <div className="max-h-[min(44vh,420px)] overflow-y-auto rounded-[9px]">
                    <CodeLines bare code={review.better} langSlug={attempt.lang} label="The better code" colors={colorsOf(review.changes)} />
                  </div>
                  <CopyButton label="Copy the better code" text={() => review.better} className="absolute top-1 right-1" />
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <NoteAction onClick={() => onUse(review.better)}>Put it in the editor</NoteAction>
                  <span className={cx("text-small", ran ? "text-ok" : "text-warn")}>{ran ? "Passes the examples" : "Not tested, it couldn't be run"}</span>
                </div>
              </TabPanel>
              <TabPanel value="good" className="outline-none">
                <ul className="grid gap-1">
                  {review.good.map((g) => (
                    <li key={g} className="flex gap-2">
                      <CheckIcon size={16} className="mt-[3px] shrink-0 text-ok" />
                      <span><Words>{g}</Words></span>
                    </li>
                  ))}
                </ul>
              </TabPanel>
              {review.compare && other && (
                <TabPanel value="compare" className="grid grid-cols-[minmax(0,1fr)] gap-2 outline-none">
                  <h4 className="font-semibold">
                    {review.compare.pick === "other" ? "Your other solution is better" : review.compare.pick === "this" ? "This one is better" : "They're about as good"}
                  </h4>
                  <p className="text-pretty text-soft"><Words>{review.compare.say}</Words></p>
                  <p className="text-small text-mute">The other one: {languageName(other.lang)}, {ago(other.submittedAt, now).toLowerCase()}</p>
                  <div className="max-h-[min(34vh,320px)] overflow-y-auto rounded-[9px]"><CodeLines bare code={other.code} langSlug={other.lang} label="Your other solution" /></div>
                </TabPanel>
              )}
            </Tabs>
          )}
        </>
      )}
    </section>
  );
}

/** The better code's lines, each in the colour of the change that made it. */
function colorsOf(changes: Change[]) {
  const colors: number[] = [];
  changes.forEach((c, i) => c.lines.forEach((n) => (colors[n - 1] ||= i + 1)));
  return Array.from(colors, (c) => c ?? 0);
}

interface ImproveProps {
  change: Change;
  at: number;
  of: number;
  langSlug: string;
  /** Your lines, when they aren't in the editor to look at. */
  yours: string;
  onAt: (at: number) => void;
  onDone: () => void;
}

/** One change: what takes the place of your lines, and why. */
function Improve({ change: c, at, of, langSlug, yours, onAt, onDone }: ImproveProps) {
  const better = level(c.code);
  const last = at === of - 1;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <div>
        <h4 className="font-semibold"><Words>{c.title}</Words></h4>
        <p className="text-pretty text-soft"><Words>{c.why}</Words></p>
      </div>
      {yours && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
          <span className="text-small text-mute">Yours</span>
          <div className="max-h-[22vh] overflow-y-auto rounded-[9px]"><CodeLines bare code={level(yours)} langSlug={langSlug} label="Your lines" /></div>
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-1">
        {better ? (
          <>
            <span className="text-small text-mute">{yours ? "Better" : c.from === c.to ? `Instead of line ${c.from}` : `Instead of lines ${c.from} to ${c.to}`}</span>
            <div className="max-h-[min(32vh,300px)] overflow-y-auto rounded-[9px]"><CodeLines bare code={better} langSlug={langSlug} label="Better" /></div>
          </>
        ) : (
          <p className="text-mute">{c.from === c.to ? `Line ${c.from} can go.` : `Lines ${c.from} to ${c.to} can go.`}</p>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        {of > 1 && <span className="mr-auto text-small text-mute tabular-nums">{at + 1} of {of}</span>}
        {of > 1 && <IconButton label="The one before" disabled={at === 0} onClick={() => onAt(at - 1)} className="size-7 disabled:opacity-40"><CaretLeftIcon size={15} /></IconButton>}
        <NoteAction onClick={last ? onDone : () => onAt(at + 1)}>{last ? "See the full code" : "Next"}</NoteAction>
      </div>
    </div>
  );
}
