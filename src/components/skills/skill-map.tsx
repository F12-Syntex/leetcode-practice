"use client";

import Link from "next/link";
import { memo, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { ArrowLeftIcon, CaretLeftIcon, CaretRightIcon, CheckIcon, CornersOutIcon, MinusIcon, PlusIcon } from "@/components/ui/icons";
import { usePhone } from "@/components/ui/use-media";
import { isTyping } from "@/components/ui/search-field";
import { ago, redo } from "@/lib/format";
import { reason } from "@/lib/refresh";
import type { Branch, Library, Step, StepState } from "@/lib/library";
import { EDGES, elbow, inside, onTopic, pathTo, stepSpots, TOPIC, U, wholeTree, WORLD, zoomed, type View } from "./map-layout";
import { useCamera } from "./use-camera";

/** How long the tree takes to appear the first time. */
const INTRO_MS = 1400;
const NONE: number[] = [];

/** The whole window is a map of the topics. Pressing one flies in, and its problems branch out of it. */
export function SkillMap({ library }: { library: Library }) {
  const { tree } = library;
  const phone = usePhone();
  const [open, setOpen] = useState<number | null>(null);
  const [route, setRoute] = useState<number[]>(NONE);
  const [intro, setIntro] = useState(true);
  const current = Math.max(0, tree.findIndex((b) => b.current));

  const home = useCallback((view: View) => (phone ? onTopic(current, view, 0.86) : wholeTree(view)), [phone, current]);
  const { box, cam, flying, dragging, square, fly, handlers } = useCamera((view) => (open === null ? home(view) : inside(tree[open], view, phone)));

  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), INTRO_MS);
    return () => clearTimeout(timer);
  }, []);

  const focus = useCallback(
    (selector: string) => void requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true })),
    [box],
  );

  const enter = useCallback(
    (i: number) => {
      setOpen(i);
      setRoute(NONE);
      fly((view) => inside(tree[i], view, phone));
      focus("[data-step=next], [data-step]");
    },
    [fly, focus, tree, phone],
  );
  const leave = useCallback(() => {
    setOpen((was) => {
      if (was !== null) focus(`[data-topic="${was}"]`);
      return null;
    });
    setRoute(NONE);
    fly((view) => wholeTree(view));
  }, [fly, focus]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || document.querySelector("[role=dialog]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const side = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (e.key === "Escape" && open !== null) leave();
      else if (side) enter(open === null ? current : Math.max(0, Math.min(tree.length - 1, open + side)));
      else if (open !== null && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        const steps = [...box.current!.querySelectorAll<HTMLElement>("[data-step]")];
        const at = steps.indexOf(document.activeElement as HTMLElement);
        steps[Math.max(0, Math.min(steps.length - 1, at + (e.key === "ArrowDown" ? 1 : -1)))]?.focus({ preventScroll: true });
      } else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [box, open, current, tree, enter, leave]);

  /** Lights the way to a topic. Tabbing to one outside the window brings it in. */
  const point = useCallback(
    (i: number | null, byKeyboard = false) => {
      setRoute(i === null ? NONE : pathTo(i));
      if (i === null || !byKeyboard) return;
      const node = box.current!.querySelector(`[data-topic="${i}"]`)!.getBoundingClientRect();
      const map = box.current!.getBoundingClientRect();
      const out = node.left < map.left || node.right > map.right || node.top < map.top || node.bottom > map.bottom;
      if (out) fly((view, now) => onTopic(i, view, now.k));
    },
    [box, fly],
  );

  const opened = open === null ? null : tree[open];
  return (
    <div
      ref={box}
      {...handlers}
      onClick={(e) => {
        if (open !== null && !(e.target as Element).closest("[data-controls],[data-topic],[data-step]")) leave();
      }}
      className={cx("absolute inset-0 touch-none overflow-clip select-none", dragging ? "cursor-grabbing **:pointer-events-none" : "cursor-grab")}
    >
      {cam && (
        <div
          className={cx("absolute top-0 left-0 origin-top-left", flying && "transition-transform duration-500 ease-[cubic-bezier(0.3,0.9,0.3,1)]")}
          style={{ width: WORLD.w, height: WORLD.h, transform: `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})` }}
        >
          <Paper />
          {square && <span className="absolute top-0 left-0 bg-hover" style={{ width: U, height: U, transform: `translate(${square.x}px, ${square.y}px)` }} />}
          <Tree tree={tree} open={open} route={route} intro={intro} onEnter={enter} onLeave={leave} onPoint={point} />
          {opened && <Inside key={opened.index} branch={opened} library={library} phone={phone} />}
        </div>
      )}

      {opened && (
        <Controls label="Topics" className="top-4 left-4 flex max-md:top-2.5 max-md:left-2.5">
          <button type="button" onClick={leave} className="flex h-control items-center gap-[7px] rounded-control pr-[13px] pl-2.5 font-medium hover:bg-active">
            <ArrowLeftIcon size={16} />
            Whole tree
          </button>
          <ControlButton label="Topic before" disabled={opened.index === 0} onClick={() => enter(opened.index - 1)}>
            <CaretLeftIcon size={16} />
          </ControlButton>
          <ControlButton label="Topic after" disabled={opened.index === tree.length - 1} onClick={() => enter(opened.index + 1)}>
            <CaretRightIcon size={16} />
          </ControlButton>
        </Controls>
      )}
      <Controls label="Zoom" className={cx("right-4 bottom-4 flex max-md:right-2.5 max-md:bottom-2.5", opened && "max-md:hidden")}>
        <div className="contents max-md:hidden">
          <ControlButton label="Zoom in" onClick={() => fly((v, c) => zoomed(c, 1.3, v.w / 2, v.h / 2))}>
            <PlusIcon size={16} />
          </ControlButton>
          <ControlButton label="Zoom out" onClick={() => fly((v, c) => zoomed(c, 0.77, v.w / 2, v.h / 2))}>
            <MinusIcon size={16} />
          </ControlButton>
        </div>
        <ControlButton label="Show the whole tree" onClick={leave}>
          <CornersOutIcon size={16} />
        </ControlButton>
      </Controls>
    </div>
  );
}

const Controls = ({ label, className, children }: { label: string; className: string; children: ReactNode }) => (
  <div data-controls role="group" aria-label={label} className={cx("absolute cursor-default rounded-full bg-glass p-1 shadow-float backdrop-blur-[22px]", className)}>
    {children}
  </div>
);

const ControlButton = ({ label, ...props }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) => (
  <button type="button" aria-label={label} title={label} className="grid size-control place-items-center rounded-control text-mute hover:bg-active hover:text-fg disabled:pointer-events-none disabled:opacity-35" {...props} />
);

/** The grid. It runs well past the tree, so dragging never shows an edge. */
const Paper = memo(function Paper() {
  const line = "var(--app-grid) 1px, transparent 1px";
  return (
    <div
      aria-hidden
      className="absolute"
      style={{ inset: -60 * U, backgroundImage: `linear-gradient(${line}), linear-gradient(90deg, ${line})`, backgroundSize: `${U}px ${U}px` }}
    />
  );
});

interface TreeProps {
  tree: Branch[];
  open: number | null;
  route: number[];
  intro: boolean;
  onEnter: (i: number) => void;
  onLeave: () => void;
  onPoint: (i: number | null, byKeyboard?: boolean) => void;
}

const Tree = memo(function Tree({ tree, open, route, intro, onEnter, onLeave, onPoint }: TreeProps) {
  const pointing = route.length > 0;
  // Finished lines are drawn last, so they sit on top where lines share a path.
  const edges = [...EDGES].sort((a, b) => Number(tree[a.from].done) - Number(tree[b.from].done));
  return (
    <>
      <svg aria-hidden width={WORLD.w} height={WORLD.h} className={cx("absolute top-0 left-0 overflow-visible transition-opacity duration-300", open !== null && "opacity-0")}>
        {edges.map((e) => {
          const lit = route.includes(e.to);
          const flow = tree[e.to].current && !tree[e.to].done;
          return (
            <path
              key={`${e.from}-${e.to}`}
              d={e.path}
              pathLength={intro && !flow ? 100 : undefined}
              fill="none"
              stroke={lit || tree[e.from].done ? "var(--app-accent)" : "var(--app-edge)"}
              strokeWidth={lit || tree[e.from].done ? 3 : 2}
              strokeDasharray={flow ? "9 6" : intro ? 100 : undefined}
              className={cx("transition-[stroke,opacity] duration-200", flow ? "animate-[edge-flow_1s_linear_infinite]" : intro && "animate-[edge-draw_0.7s_0.25s_ease-out_backwards]", pointing && !lit && "opacity-35")}
            />
          );
        })}
      </svg>
      <ol aria-label="Topics in order">
        {tree.map((b) => (
          <Node
            key={b.name}
            branch={b}
            intro={intro}
            open={open === b.index}
            hidden={open !== null && open !== b.index}
            dim={pointing && !route.includes(b.index)}
            onPress={() => (open === b.index ? onLeave() : onEnter(b.index))}
            onPoint={open === null ? onPoint : undefined}
          />
        ))}
      </ol>
    </>
  );
});

const MARK: Record<StepState, string> = {
  solved: "bg-ok",
  redo: "bg-edge",
  next: "shadow-[inset_0_0_0_2px_var(--app-accent)]",
  started: "bg-edge",
  new: "bg-empty",
};

interface NodeProps {
  branch: Branch;
  intro: boolean;
  open: boolean;
  hidden: boolean;
  dim: boolean;
  onPress: () => void;
  onPoint?: TreeProps["onPoint"];
}

function Node({ branch: b, intro, open, hidden, dim, onPress, onPoint }: NodeProps) {
  return (
    <li
      className={cx("absolute transition-opacity duration-300", intro && "animate-[pop-in_0.4s_cubic-bezier(0.2,0.9,0.3,1.2)_backwards]", hidden ? "pointer-events-none opacity-0" : dim && "opacity-40")}
      style={{ left: b.x * U, top: b.y * U, width: TOPIC.w * U, height: TOPIC.h * U, animationDelay: `${b.x * 10 + b.y * 6}ms` }}
    >
      <button
        type="button"
        data-topic={b.index}
        aria-expanded={open}
        tabIndex={hidden ? -1 : 0}
        onClick={onPress}
        onPointerEnter={(e) => e.pointerType === "mouse" && onPoint?.(b.index)}
        onPointerLeave={() => onPoint?.(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && onPoint?.(b.index, true)}
        onBlur={() => onPoint?.(null)}
        className={cx(
          "absolute inset-0 grid grid-rows-[22px_20px_1fr] rounded-pop pt-[13px] pr-[13px] pb-[13px] pl-[17px] text-left transition-[box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:shadow-lift",
          b.done ? "bg-accent text-on-accent shadow-tile" : "bg-pop",
          !b.done && (b.current ? "shadow-[0_0_0_2.5px_var(--app-accent)]" : "shadow-tile"),
        )}
      >
        {b.current && !open && <span aria-hidden className="pointer-events-none absolute inset-0 animate-[ripple_2.4s_ease-out_infinite] rounded-pop shadow-[0_0_0_3px_var(--app-accent)] motion-reduce:hidden" />}
        <span className="font-semibold tracking-[-0.015em] whitespace-nowrap">{b.name}</span>
        <span className={cx("text-small whitespace-nowrap", b.done ? "opacity-90" : "text-mute")}>
          {b.finished} of {b.steps.length} done
          {b.redo > 0 && <span className="ml-[7px]">{b.redo} to redo</span>}
        </span>
        <span aria-hidden className="flex gap-1 self-end">
          {b.steps.map((s) => (
            <i key={s.slug} className={cx("h-3 max-w-[34px] flex-1 rounded-[4px]", b.done ? "bg-on-accent" : MARK[s.state])} />
          ))}
        </span>
      </button>
      <span
        aria-hidden
        className={cx(
          "pointer-events-none absolute -top-2.5 -left-2.5 grid size-[26px] place-items-center rounded-full text-small font-semibold tabular-nums",
          b.done ? "bg-pop text-accent shadow-[0_0_0_2px_var(--app-accent)]" : b.current ? "bg-accent text-on-accent" : "bg-pop text-mute shadow-[0_0_0_1px_var(--app-edge)]",
        )}
      >
        {b.done ? <CheckIcon size={13} weight="bold" /> : b.index + 1}
      </span>
    </li>
  );
}

function describe({ row, difficulty }: Step, now: number): string {
  if (row?.solved) {
    const solved = `solved ${ago(row.review.lastSolvedAt!, now).toLowerCase()}`;
    return row.finished ? `${difficulty}, ${solved}, again ${redo(row.dueIn).toLowerCase()}` : `${difficulty}, do it again, last ${solved}`;
  }
  return row ? `${difficulty}, not solved yet` : difficulty;
}

/** An open topic: what it's for, how it's going, and its problems branching off it. */
function Inside({ branch: b, library, phone }: { branch: Branch; library: Library; phone: boolean }) {
  const spots = useMemo(() => stepSpots(b, phone), [b, phone]);
  const stat = library.topics.find((t) => t.name === b.name);
  return (
    <div className="absolute" style={{ left: b.x * U, top: b.y * U }}>
      {!phone && (
        <svg aria-hidden width={1} height={1} className="absolute top-0 left-0 animate-[pop-in_0.3s_backwards] overflow-visible">
          {b.steps.map((s, i) => (
            <path
              key={s.slug}
              d={elbow(TOPIC.w * U, 1.5 * U, spots[i].x * U, (spots[i].y + 1) * U, 6 * U)}
              fill="none"
              stroke={s.row?.finished ? "var(--app-accent)" : "var(--app-edge)"}
              strokeWidth={s.row?.finished ? 3 : 2}
            />
          ))}
        </svg>
      )}
      <div className={cx("absolute top-[116px] left-0 text-small leading-normal", phone ? "w-[330px]" : "w-[190px]")}>
        <p>{b.about}</p>
        {b.next && b.next.why !== "new" && <p className="mt-1.5 font-medium">Next, {b.next.title}. {reason(b.next)}</p>}
        {b.done && b.refreshed && <p className="mt-1.5 font-medium">Refreshed. The old problems come back a few at a time.</p>}
        <p className="mt-1.5 text-mute">
          {stat?.tries
            ? `You pass ${stat.rate}% of your tries here${stat.averageMinutes === null ? "." : ` and take about ${stat.averageMinutes} minutes.`}`
            : "You haven't tried this topic yet."}
        </p>
      </div>
      <ol aria-label={`Problems in ${b.name}`}>
        {b.steps.map((s, i) => {
          const next = s.slug === b.next?.slug;
          return (
            <li key={s.slug} className="absolute animate-[branch-in_0.34s_cubic-bezier(0.2,0.9,0.3,1)_backwards]" style={{ left: spots[i].x * U, top: spots[i].y * U, animationDelay: `${100 + i * 45}ms` }}>
              <Link
                href={`/problems/${s.slug}`}
                prefetch={false}
                draggable={false}
                data-step={next ? "next" : s.state}
                className={cx(
                  "grid h-[68px] w-[340px] grid-cols-[28px_minmax(0,1fr)] grid-rows-2 gap-x-3 rounded-pop bg-pop py-3 pr-4 pl-3.5 transition-[box-shadow,translate] duration-150 hover:translate-x-[3px] hover:shadow-lift",
                  next ? "shadow-[0_0_0_2px_var(--app-accent)]" : "shadow-tile",
                )}
              >
                <span
                  className={cx(
                    "row-span-2 grid size-7 place-items-center self-center rounded-full text-small font-semibold tabular-nums",
                    s.state === "solved" ? "bg-ok-tint text-ok" : next ? "bg-tint text-accent" : "bg-track text-mute",
                  )}
                >
                  {s.state === "solved" ? <CheckIcon size={12} weight="bold" /> : i + 1}
                </span>
                <span className="self-end truncate font-semibold">{s.title}</span>
                <span className="text-small text-mute">{describe(s, library.now)}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
