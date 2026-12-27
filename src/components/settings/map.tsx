"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";

export interface BoxProps {
  /** Nothing goes there yet, so the box and its line are dashed. */
  off?: boolean;
}

/** One place on the map. */
export function Box({ title, icon, state, ready, off, children }: BoxProps & { title: string; icon: ReactNode; state?: string; /** Whether that state is a good one. */ ready?: boolean; children: ReactNode }) {
  return (
    <section
      data-box
      aria-label={title}
      className={cx("grid content-start gap-3 rounded-pop p-4", off ? "outline-[1.5px] -outline-offset-1 outline-edge outline-dashed" : "bg-control shadow-tile")}
    >
      <div className="flex min-h-6 items-center gap-2.5">
        <span className="shrink-0 text-mute">{icon}</span>
        <h2 className="flex-1 text-title font-semibold">{title}</h2>
        {state && <span className={cx("text-small tabular-nums", ready === undefined ? "text-mute" : ready ? "font-medium text-ok" : "font-medium text-warn")}>{state}</span>}
      </div>
      {children}
    </section>
  );
}

export interface Place {
  name: string;
  /** What travels along the line. */
  sends: string;
  off?: boolean;
  box: ReactNode;
}

interface Line {
  path: string;
  /** Where it arrives. */
  y: number;
  /** Which side of the line its words go, so the curve never crosses them. */
  under: boolean;
}

/** The app on the left and the places it talks to on the right, joined by lines. In a narrow window they stack. */
export function SettingsMap({ app, places }: { app: ReactNode; places: Place[] }) {
  const map = useRef<HTMLDivElement>(null);
  const gap = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  // The boxes grow and shrink with what is in them, so the lines are measured, not fixed.
  useLayoutEffect(() => {
    const boxes = [...map.current!.querySelectorAll<HTMLElement>("[data-box]")];
    const measure = () => {
      const from = gap.current!.getBoundingClientRect();
      const [start, ...ends] = boxes.map((b) => {
        const r = b.getBoundingClientRect();
        return r.top + r.height / 2 - from.top;
      });
      setLines(
        ends.map((y, i) => {
          const leave = start + (i - (ends.length - 1) / 2) * 20;
          return { y, under: y > leave + 40, path: `M0 ${leave}C${from.width / 2} ${leave} ${from.width / 2} ${y} ${from.width} ${y}` };
        }),
      );
    };
    const watch = new ResizeObserver(measure);
    boxes.forEach((b) => watch.observe(b));
    watch.observe(map.current!);
    return () => watch.disconnect();
  }, []);

  return (
    <div ref={map} className="grid max-w-[1400px] gap-4 px-gutter py-6 max-map:max-w-[672px] map:grid-cols-[300px_minmax(240px,1fr)_minmax(0,600px)] map:gap-0">
      <div className="self-center max-map:self-auto">{app}</div>
      <div ref={gap} className="relative max-map:hidden">
        <svg aria-hidden className="absolute inset-0 size-full overflow-visible">
          {lines.map((l, i) => (
            <path key={i} d={l.path} fill="none" stroke="var(--app-edge)" strokeWidth={2} strokeLinecap="round" strokeDasharray={places[i].off ? "3 7" : undefined} />
          ))}
        </svg>
        {lines.map((l, i) => (
          <p key={i} className={cx("absolute right-4 w-[128px] text-right text-small text-mute", l.under ? "mt-2.5" : "-translate-y-full -mt-2.5")} style={{ top: l.y }}>
            {places[i].sends}
          </p>
        ))}
      </div>
      <div className="grid gap-5 max-map:gap-4">
        {places.map((p) => (
          <div key={p.name}>{p.box}</div>
        ))}
      </div>
    </div>
  );
}
