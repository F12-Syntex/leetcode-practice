"use client";

import { useId, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { layGraph, laySpans, layTree, type Laid } from "@/lib/teach/layout";
import type { Cell, Drawing, Picture as Drawings, Tone } from "@/lib/teach/picture";

interface Taps {
  /** The cells picked so far. */
  picked: string[];
  onTap: (id: string) => void;
}
interface One {
  d: Drawing;
  large: boolean;
  taps?: Taps;
  /** Where the line under spans starts and ends, so that two drawings of them line up. */
  line: [number, number];
}

/** Draws what the AI chose to show. With `taps`, the first drawing can be tapped. */
export function Picture({ drawings, large = false, taps }: { drawings: Drawings; large?: boolean; taps?: Taps }) {
  const ends = drawings.flatMap((d) => d.spans.flat());
  const line: [number, number] = [Math.min(...ends), Math.max(...ends)];
  const named = drawings.some((d) => d.name);
  return (
    <div className={cx("flex flex-wrap items-start", large ? "gap-x-10 gap-y-5" : "gap-x-6 gap-y-3")}>
      {drawings.map((d, i) => (
        <figure key={i} className="min-w-0 max-w-full">
          {/* One without a name still lines up with the ones beside it. */}
          {named && <figcaption className="mb-1.5 text-small text-mute">{d.name || "\u00a0"}</figcaption>}
          <div className="max-w-full overflow-x-auto p-0.5">
            <One d={d} large={large} taps={i === 0 ? taps : undefined} line={line} />
          </div>
        </figure>
      ))}
    </div>
  );
}

function One(p: One) {
  const { d } = p;
  if (d.kind === "sketch") return <Sketch {...p} />;
  if (!d.cells.length) return <span className="text-mute">Empty</span>;
  switch (d.kind) {
    case "row":
    case "queue":
      return <Row {...p} />;
    case "bars":
      return <Bars {...p} />;
    case "grid":
      return <Grid {...p} />;
    case "stack":
      return <Stack {...p} />;
    case "set":
    case "map":
      return <Pills {...p} />;
    case "list":
      return <Chain {...p} />;
    case "tree":
      return <Nodes {...p} laid={layTree(d, p.large ? 46 : 34)} />;
    case "graph":
      return <Nodes {...p} laid={layGraph(d, p.large ? 46 : 34)} />;
    case "spans":
      return <Spans {...p} />;
    case "value":
      return <span className={cx("font-mono font-medium", p.large ? "text-large" : "text-title")}>{d.cells[0].text}</span>;
  }
}

const TONE: Record<Tone, string> = {
  on: "bg-mark text-mark-ink",
  good: "bg-ok-tint text-ok shadow-[inset_0_0_0_1.5px_var(--app-ok)]",
  bad: "bg-bad-tint text-bad shadow-[inset_0_0_0_1.5px_var(--app-bad)]",
  dim: "text-mute line-through decoration-edge",
};
const inRange = (d: Drawing, i: number) => d.range !== null && i >= d.range[0] && i <= d.range[1];

/** One box, which is a button while there is something to tap. */
function Box({ d, cell, i, taps, plain = "", className }: Omit<One, "large" | "line"> & { cell: Cell; i: number; plain?: string; className: string }) {
  const tone = d.tones[cell.id] ?? (inRange(d, i) ? "on" : null);
  const picked = taps?.picked.includes(cell.id);
  const look = cx(
    "grid shrink-0 place-items-center font-mono whitespace-pre transition-colors",
    picked ? TONE.on : tone ? TONE[tone] : plain,
    // A mark inside the stretch still has to stand out.
    d.tones[cell.id] === "on" && inRange(d, i) && "shadow-[inset_0_0_0_2px_var(--app-mark-strong)]",
    className,
  );
  if (!taps) return <span className={look}>{cell.text}</span>;
  return (
    <button type="button" aria-pressed={picked} aria-label={`${cell.text || "empty"}, place ${cell.id}`} onClick={() => taps.onTap(cell.id)} className={cx(look, !picked && "hover:bg-active")}>
      {cell.text}
    </button>
  );
}

const Pointers = ({ names }: { names?: string[] }) => (
  <span className="block min-h-4 text-center text-tiny leading-4 font-medium whitespace-nowrap">{names?.map((n) => <span key={n} className="block">{n}</span>)}</span>
);

function Row({ d, large, taps }: One) {
  const pointed = Object.keys(d.pointers).length > 0;
  return (
    <div className="w-max">
      <div className="flex rounded-[10px] bg-track">
        {d.cells.map((c, i) => (
          <Box key={c.id} d={d} cell={c} i={i} taps={taps} className={cx("rounded-[10px]", large ? "h-11 min-w-11 px-2.5 text-title" : "h-8 min-w-8 px-1.5")} />
        ))}
      </div>
      {(pointed || large) && (
        <div className="flex">
          {d.cells.map((c, i) => (
            // As wide as the box above it, which its own text decides.
            <span key={c.id} className={cx("relative shrink-0", large ? "min-w-11 px-2.5 text-title" : "min-w-8 px-1.5")}>
              <span aria-hidden className="invisible block h-0 overflow-hidden font-mono whitespace-pre">{c.text}</span>
              {large && d.kind === "row" && <span className="block text-center text-tiny text-mute tabular-nums">{i}</span>}
              {pointed && <Pointers names={d.pointers[c.id]} />}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Bars({ d, large, taps }: One) {
  const tall = large ? 130 : 72;
  const most = Math.max(1, ...d.cells.map((c) => Math.abs(Number(c.text))));
  return (
    <div className="flex w-max items-end gap-1">
      {d.cells.map((c, i) => {
        const tone = d.tones[c.id] ?? (inRange(d, i) ? "on" : null);
        const picked = taps?.picked.includes(c.id);
        const bar = (
          <>
            <span
              className={cx("block w-full rounded-t-[5px] rounded-b-[2px] transition-[height,background-color]", picked || tone === "on" ? "bg-mark-strong" : tone === "good" ? "bg-ok" : tone === "bad" ? "bg-bad" : tone === "dim" ? "bg-track" : "bg-edge")}
              style={{ height: Math.max(3, (Math.abs(Number(c.text)) / most) * tall) }}
            />
            <span className="mt-1 font-mono text-small">{c.text}</span>
            <Pointers names={d.pointers[c.id]} />
          </>
        );
        const box = cx("flex flex-col items-center justify-end", large ? "min-w-9" : "min-w-6");
        return taps ? (
          <button key={c.id} type="button" aria-pressed={picked} aria-label={`${c.text}, place ${i}`} onClick={() => taps.onTap(c.id)} className={box}>{bar}</button>
        ) : (
          <span key={c.id} className={box}>{bar}</span>
        );
      })}
    </div>
  );
}

function Grid({ d, large, taps }: One) {
  return (
    <div className="grid w-max gap-[3px]" style={{ gridTemplateColumns: `repeat(${d.across}, auto)` }}>
      {d.cells.map((c, i) => (
        <span key={c.id} className="relative grid">
          <Box d={d} cell={c} i={i} taps={taps} plain="bg-track" className={cx("rounded-[7px]", large ? "h-10 min-w-10 px-1.5" : "h-7 min-w-7 px-1 text-small")} />
          {d.pointers[c.id] && <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate text-center text-[9px] leading-3 font-medium">{d.pointers[c.id].join()}</span>}
        </span>
      ))}
    </div>
  );
}

function Stack({ d, large, taps }: One) {
  return (
    <div className="grid w-max min-w-16 gap-[3px]">
      {d.cells.map((c, i) => ({ c, i })).reverse().map(({ c, i }) => (
        <span key={c.id} className="flex items-center gap-2">
          <Box d={d} cell={c} i={i} taps={taps} plain="bg-track" className={cx("flex-1 rounded-[7px]", large ? "h-9 min-w-20 px-3" : "h-7 min-w-14 px-2")} />
          <span className="min-w-6 text-tiny text-mute">{i === d.cells.length - 1 ? "top" : ""}</span>
        </span>
      ))}
    </div>
  );
}

function Pills({ d, large, taps }: One) {
  return (
    <div className="flex max-w-md flex-wrap gap-1.5">
      {d.cells.map((c, i) => (
        <span key={c.id} className={cx("flex items-center rounded-full bg-track", large ? "h-9" : "h-7")}>
          <Box d={d} cell={c} i={i} taps={taps} className={cx("h-full rounded-full", large ? "min-w-9 px-3" : "min-w-7 px-2")} />
          {d.kind === "map" && <span className="pr-3 pl-2 font-mono text-soft">{d.values[i]}</span>}
        </span>
      ))}
    </div>
  );
}

function Chain({ d, large, taps }: One) {
  const back = d.edges[0];
  return (
    <div className="flex w-max items-start">
      {d.cells.map((c, i) => (
        <span key={c.id} className="flex items-start">
          <span className="grid justify-items-center">
            <Box d={d} cell={c} i={i} taps={taps} plain="bg-track" className={cx("rounded-[10px]", large ? "h-11 min-w-11 px-2.5 text-title" : "h-8 min-w-8 px-1.5")} />
            <Pointers names={d.pointers[c.id]} />
          </span>
          {i < d.cells.length - 1 && (
            <svg aria-hidden width="22" height={large ? 44 : 32} viewBox="0 0 22 32" className="text-edge" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M3 16h15M14 12l4 4-4 4" />
            </svg>
          )}
        </span>
      ))}
      {back && <span className={cx("pl-2 text-small text-mute", large ? "leading-11" : "leading-8")}>back to {d.cells[Number(back.to)]?.text}</span>}
    </div>
  );
}

const FILL: Record<Tone | "plain", string> = {
  on: "fill-mark stroke-mark-strong",
  good: "fill-ok-tint stroke-ok",
  bad: "fill-bad-tint stroke-bad",
  dim: "fill-bg stroke-line",
  plain: "fill-bg stroke-edge",
};
const INK: Record<Tone | "plain", string> = { on: "fill-mark-ink", good: "fill-ok", bad: "fill-bad", dim: "fill-mute", plain: "fill-fg" };

function Tappable({ id, label, taps, children }: { id: string; label: string; taps?: Taps; children: ReactNode }) {
  if (!taps) return <g>{children}</g>;
  const press = (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    taps.onTap(id);
  };
  return (
    <g role="button" tabIndex={0} aria-label={label} aria-pressed={taps.picked.includes(id)} onClick={() => taps.onTap(id)} onKeyDown={press} className="cursor-pointer">
      {children}
    </g>
  );
}

function Head({ id }: { id: string }) {
  return (
    <defs>
      <marker id={id} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M1 1l6 3-6 3" className="fill-none stroke-mute" strokeWidth="1.4" />
      </marker>
    </defs>
  );
}

/** Circles joined by lines: trees and graphs. */
function Nodes({ d, large, taps, laid }: One & { laid: Laid }) {
  const head = useId();
  const r = large ? 17 : 13;
  const below = Object.keys(d.pointers).length ? 14 : 0;
  return (
    <svg width={laid.width} height={laid.height + below} viewBox={`0 0 ${laid.width} ${laid.height + below}`} className="block" role="group" aria-label={d.name || d.kind}>
      <Head id={head} />
      {d.edges.map(({ from, to, label }) => {
        const [a, b] = [laid.spots[from], laid.spots[to]];
        if (!a || !b) return null;
        const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const [dx, dy] = [((b.x - a.x) / long) * (r + 2), ((b.y - a.y) / long) * (r + 2)];
        return (
          <g key={`${from}>${to}`}>
            <line x1={a.x + dx} y1={a.y + dy} x2={b.x - dx} y2={b.y - dy} className="stroke-edge" strokeWidth="1.5" markerEnd={d.directed ? `url(#${head})` : undefined} />
            {d.kind === "graph" && label && <text x={(a.x + b.x) / 2 + 5} y={(a.y + b.y) / 2 - 3} className="fill-mute text-tiny">{label}</text>}
          </g>
        );
      })}
      {d.cells.map((c) => {
        const at = laid.spots[c.id];
        if (!at) return null;
        const tone = taps?.picked.includes(c.id) ? "on" : (d.tones[c.id] ?? "plain");
        const wide = Math.max(r, c.text.length * (large ? 4.6 : 4) + 5);
        return (
          <Tappable key={c.id} id={c.id} label={c.text} taps={taps}>
            <rect x={at.x - wide} y={at.y - r} width={wide * 2} height={r * 2} rx={r} strokeWidth="1.5" className={cx("transition-colors", FILL[tone])} />
            <text x={at.x} y={at.y + 4.5} textAnchor="middle" className={cx("font-mono", large ? "text-body" : "text-small", INK[tone])}>{c.text}</text>
            {d.pointers[c.id] && <text x={at.x} y={at.y + r + 12} textAnchor="middle" className="fill-fg text-tiny font-medium">{d.pointers[c.id].join(", ")}</text>}
          </Tappable>
        );
      })}
    </svg>
  );
}

function Spans({ d, large, taps, line: [from, to] }: One) {
  const { row, rows } = laySpans(d.spans);
  const [wide, tall] = large ? [420, 30] : [270, 24];
  const x = (n: number) => 8 + ((n - from) / (to - from || 1)) * (wide - 16);
  // Numbers too close to the one before are left out.
  const ticks = [...new Set(d.spans.flat())].sort((a, b) => a - b).reduce<number[]>((kept, n) => (kept.length && x(n) - x(kept.at(-1)!) < 20 ? kept : [...kept, n]), []);
  return (
    <svg width={wide} viewBox={`0 0 ${wide} ${rows * tall + 20}`} className="block h-auto max-w-full" role="group" aria-label={d.name || "Spans"}>
      {d.cells.map((c, i) => {
        const [a, b] = d.spans[i];
        const tone: Tone | "plain" = taps?.picked.includes(c.id) ? "on" : (d.tones[c.id] ?? "plain");
        return (
          <Tappable key={c.id} id={c.id} label={c.text} taps={taps}>
            <rect x={x(a)} y={row[i] * tall + 2} width={Math.max(6, x(b) - x(a))} height={tall - 6} rx={6} className={d.tones[c.id] || tone === "on" ? FILL[tone] : "fill-active"} strokeWidth="1.5" />
            {x(b) - x(a) > c.text.length * 7 && <text x={(x(a) + x(b)) / 2} y={row[i] * tall + tall / 2 + 3.5} textAnchor="middle" className={cx("text-small", INK[tone])}>{c.text}</text>}
          </Tappable>
        );
      })}
      {ticks.map((n) => (
        <text key={n} x={x(n)} y={rows * tall + 14} textAnchor="middle" className="fill-mute text-tiny tabular-nums">{n}</text>
      ))}
    </svg>
  );
}

/** Whatever the other drawings can't show, from boxes, circles, arrows and words. */
function Sketch({ d, large }: One) {
  const head = useId();
  const low = Math.min(60, Math.max(...d.shapes.map((s) => Math.max(s.y, s.y + s.h) + 4)));
  return (
    <svg viewBox={`-1 -1 102 ${low + 2}`} className={cx("block h-auto", large ? "w-[440px]" : "w-[270px]", "max-w-full")} role="img" aria-label={d.name || d.shapes.map((s) => s.text).filter(Boolean).join(", ")}>
      <Head id={head} />
      {d.shapes.map((s, i) => {
        const tone: Tone | "plain" = s.tone ?? "plain";
        const middle = { x: s.x + s.w / 2, y: s.y + s.h / 2 };
        const words = (x: number, y: number) =>
          s.text && <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize="4.2" className={s.tone || s.shape === "box" || s.shape === "circle" ? INK[tone] : "fill-soft"}>{s.text}</text>;
        if (s.shape === "text") return <g key={i}>{words(s.x, s.y)}</g>;
        if (s.shape === "box") return <g key={i}><rect x={s.x} y={s.y} width={Math.abs(s.w)} height={Math.abs(s.h)} rx="1.6" strokeWidth="0.4" className={FILL[tone]} />{words(middle.x, middle.y)}</g>;
        if (s.shape === "circle") return <g key={i}><ellipse cx={middle.x} cy={middle.y} rx={Math.abs(s.w / 2)} ry={Math.abs(s.h / 2)} strokeWidth="0.4" className={FILL[tone]} />{words(middle.x, middle.y)}</g>;
        return (
          <g key={i}>
            <line x1={s.x} y1={s.y} x2={s.x + s.w} y2={s.y + s.h} strokeWidth="0.5" className={tone === "bad" ? "stroke-bad" : tone === "good" ? "stroke-ok" : tone === "on" ? "stroke-mark-strong" : "stroke-mute"} markerEnd={s.shape === "arrow" ? `url(#${head})` : undefined} />
            {words(middle.x, middle.y - 3)}
          </g>
        );
      })}
    </svg>
  );
}
