"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from "react";
import { cx } from "@/components/ui/cx";
import { isTyping } from "@/components/ui/search-field";
import { Tip } from "@/components/ui/tip";
import { ago, redo } from "@/lib/format";
import type { Branch, Library, Step, StepState } from "@/lib/library";
import { TOPICS } from "@/lib/topics";

/** The most problems a topic has. */
const ACROSS = 6;
/** Pixels between two lines, and from the edge to the first one. */
const LANE = 16;
const EDGE = 22;
const BEND = 12;
const LINES_WIDTH = EDGE + Math.max(...TOPICS.map((t) => t.lane)) * LANE + LANE;

export const LOOK: Record<StepState, string> = {
  solved: "bg-accent text-on-accent",
  redo: "bg-active text-fg",
  next: "bg-here text-on-here",
  started: "text-soft",
  new: "text-soft",
};

/** The skill tree as a sheet: a row per topic, its problems across. It fills the window, and scrolls when that's too small. */
export function SkillSheet({ library }: { library: Library | null }) {
  const box = useRef<HTMLDivElement>(null);

  // Without anything focused, the first arrow key goes to the problem to do now.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!e.key.startsWith("Arrow") || document.activeElement !== document.body || isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.querySelector("[role=dialog],[role=menu]")) return;
      e.preventDefault();
      box.current?.querySelector<HTMLElement>("a[tabindex='0']")?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  return (
    <div ref={box} className="absolute inset-0 overflow-auto overscroll-contain" onKeyDown={moveFocus}>
      <table className="h-full min-h-[576px] w-full min-w-[1080px] table-fixed border-separate border-spacing-0 tabular-nums" aria-label="Skill tree">
        <colgroup>
          <col className="w-[308px] max-md:w-[132px]" />
          {Array.from({ length: ACROSS }, (_, i) => (
            <col key={i} />
          ))}
          <col className="w-[76px]" />
        </colgroup>
        <thead>
          <tr className="h-[30px] text-small text-mute">
            <th scope="col" className={cx(HEAD, "left-0 z-30 pl-(--lines) max-md:pl-gutter")} style={{ "--lines": `${LINES_WIDTH}px` } as CSSProperties}>
              Topic
            </th>
            {Array.from({ length: ACROSS }, (_, i) => (
              <th key={i} scope="col" className={HEAD}>
                {i + 1}
              </th>
            ))}
            <th scope="col" className={HEAD}>
              Done
            </th>
          </tr>
        </thead>
        <tbody>
          {TOPICS.map((topic, i) => {
            const branch = library?.tree[i];
            return (
              <tr key={topic.name} className="h-[calc((100%-30px)/13)]">
                <th scope="row" className="sticky left-0 z-10 border-r border-b border-line bg-bg p-0 text-left font-semibold">
                  <Lines at={i} tree={library?.tree} />
                  <Tip text={aboutTopic(topic.about, library, topic.name)}>
                    <span className="absolute inset-0 flex items-center pr-2 pl-(--lines) leading-tight max-md:pl-gutter" style={{ "--lines": `${LINES_WIDTH}px` } as CSSProperties}>
                      {topic.name}
                    </span>
                  </Tip>
                </th>
                {Array.from({ length: ACROSS }, (_, j) => {
                  const step = branch?.steps[j];
                  return step ? <Problem key={step.slug} step={step} library={library!} first={step.slug === library!.next?.slug || (!library!.next && !i && !j)} /> : <td key={j} className="border-r border-b border-line" />;
                })}
                <td className="border-r border-b border-line px-3 whitespace-nowrap">{branch && `${branch.finished} of ${branch.steps.length}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const HEAD = "sticky top-0 z-20 border-r border-b border-line bg-head px-3 text-left font-normal";

function aboutTopic(about: string, library: Library | null, name: string): string {
  const stat = library?.topics.find((t) => t.name === name);
  if (!stat?.tries) return about;
  return `${about} You pass ${stat.rate}% of your tries here${stat.averageMinutes === null ? "." : ` and take about ${stat.averageMinutes} minutes.`}`;
}

/** One problem. Only one of them is reached with Tab, and the arrow keys go to the others. */
function Problem({ step, library, first }: { step: Step; library: Library; first: boolean }) {
  return (
    <td className={cx("relative border-r border-b p-0", step.state === "solved" ? "border-[color-mix(in_srgb,var(--app-accent)_82%,var(--app-bg))]" : "border-line", LOOK[step.state])}>
      <Tip text={`${step.title}. ${details(step, library.now)}.`}>
        <Link
          href={`/problems/${step.slug}`}
          prefetch={false}
          tabIndex={first ? 0 : -1}
          className="absolute inset-0 flex flex-col justify-center px-3 leading-[1.3] transition-shadow hover:shadow-[inset_0_0_0_2px_var(--app-accent)] focus-visible:-outline-offset-4 focus-visible:outline-current"
        >
          <span className="truncate font-medium">{step.title}</span>
          <span className="truncate text-small opacity-80">{status(step, library.now)}</span>
        </Link>
      </Tip>
    </td>
  );
}

function status({ row, difficulty }: Step, now: number): string {
  if (row?.solved) return `${row.finished ? "Solved" : "Last solved"} ${ago(row.review.lastSolvedAt!, now).toLowerCase()}`;
  return row?.attempts.length ? `Tried ${ago(row.attempts.at(-1)!.submittedAt, now).toLowerCase()}` : difficulty;
}

function details(step: Step, now: number): string {
  const { row, difficulty } = step;
  const said = status(step, now);
  if (said === difficulty) return difficulty;
  return `${difficulty}, ${said.toLowerCase()}${row?.finished ? `, again ${redo(row.dueIn).toLowerCase()}` : ""}`;
}

/** The part of the tree's lines that runs through one row. Each row draws its own, so they fit any row height. */
function Lines({ at, tree }: { at: number; tree?: Branch[] }) {
  const x = (i: number) => EDGE + TOPICS[i].lane * LANE;
  const color = (from: number) => (tree?.[from].done ? "var(--app-accent)" : "var(--app-edge)");
  const edges = TOPICS.flatMap((t, to) => t.after.map((from) => ({ from, to })))
    .filter((e) => e.from <= at && at <= e.to)
    // Finished lines are drawn last, so they sit on top where lines share a path.
    .sort((a, b) => Number(tree?.[a.from].done ?? false) - Number(tree?.[b.from].done ?? false));
  const branch = tree?.[at];
  const dot = branch?.current ? "border-here bg-here" : branch?.done ? "border-accent bg-accent" : branch?.finished ? "border-accent bg-bg" : "border-edge bg-bg";
  return (
    <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 max-md:hidden" style={{ width: LINES_WIDTH }}>
      {edges.map(({ from, to }) => {
        const key = `${from}-${to}`;
        const line = { borderColor: color(from) };
        const left = x(from) - 1.25;
        if (at === from) return <i key={key} className="absolute top-1/2 -bottom-px border-l-[2.5px]" style={{ ...line, left }} />;
        if (at < to || x(from) === x(to)) return <i key={key} className={cx("absolute top-0 border-l-[2.5px]", at < to ? "-bottom-px" : "bottom-1/2")} style={{ ...line, left }} />;
        return <i key={key} className="absolute top-0 border-b-[2.5px] border-l-[2.5px]" style={{ ...line, left, width: x(to) - x(from), height: "calc(50% + 1.25px)", borderBottomLeftRadius: BEND }} />;
      })}
      <i className={cx("absolute top-1/2 size-4 -translate-1/2 rounded-full border-[2.5px]", dot)} style={{ left: x(at) }} />
    </span>
  );
}

const MOVES: Record<string, [down: number, right: number]> = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] };

function moveFocus(e: KeyboardEvent<HTMLDivElement>) {
  const move = MOVES[e.key];
  const cell = (e.target as HTMLElement).closest("td");
  if (!move || !cell || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault();
  const rows = (cell.closest("tbody") as HTMLTableSectionElement).rows;
  const row = (cell.parentElement as HTMLTableRowElement).sectionRowIndex + move[0];
  const links = rows[row]?.querySelectorAll("a");
  // A shorter row has no problem right below, so its last one is the nearest.
  const next = links?.[Math.min(links.length - 1, cell.cellIndex - 1 + move[1])];
  next?.focus();
  next?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
