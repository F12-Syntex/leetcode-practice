"use client";

import { BlockType, type EditorView } from "@codemirror/view";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { JOIN } from "./editor-theme";

/** Something that belongs to some lines: beside them when there is room, above them when there isn't. */
export interface Card {
  key: string;
  /** The first stretch of its lines. */
  line: number;
  to: number;
  color: number;
  /** Kept where it can be seen, even when its lines can't. */
  fit?: boolean;
  /** Not about any lines here, so nothing ties it to them. */
  loose?: boolean;
  /** Without room beside the code it goes under its lines, not above them. */
  under?: boolean;
  node: ReactNode;
}

const GAP = 8;

/** From the lines on the left to their card on the right, which may have had to move down. */
const joined = ([a, b]: number[], [c, d]: number[]) => {
  const half = JOIN / 2;
  return `path("M0 ${a}C${half} ${a} ${half} ${c} ${JOIN} ${c}L${JOIN} ${d}C${half} ${d} ${half} ${b} 0 ${b}Z")`;
};

/** The cards beside the code. Each starts level with its lines, unless the one before is in the way. */
export function Margin({ view, host, cards, placeRef }: { view: RefObject<EditorView | null>; host: HTMLElement; cards: Card[]; placeRef: RefObject<() => void> }) {
  const box = useRef<HTMLDivElement>(null);
  const joins = useRef<SVGSVGElement>(null);
  const lines = cards.map((c) => `${c.line}-${c.to}-${c.fit ? 1 : 0}-${c.loose ? 1 : 0}`).join();
  // Cards for a new reading are new elements, so they have to be measured again.
  const keys = cards.map((c) => c.key).join();

  useEffect(() => {
    const place = () => {
      const v = view.current;
      if (!v) return;
      v.requestMeasure({
        key: box,
        read: () => {
          let free = 0;
          // Only the line itself, without a note that sits above or below it.
          const block = (n: number) => {
            const all = v.lineBlockAt(v.state.doc.line(Math.min(n, v.state.doc.lines)).from);
            return Array.isArray(all.type) ? (all.type.find((b) => b.type === BlockType.Text) ?? all) : all;
          };
          const all = [...(box.current?.children ?? [])];
          // The cards were swapped before this ran. The new ones ask for themselves.
          if (all.length !== (lines ? lines.split(",").length : 0)) return [];
          return all.map((el, i) => {
            const [from, to, fit, loose] = lines.split(",")[i].split("-").map(Number);
            const code = [block(from).top + v.documentPadding.top, block(to).bottom + v.documentPadding.top];
            const { scrollTop, clientHeight } = v.scrollDOM;
            const height = (el as HTMLElement).offsetHeight;
            const lowest = scrollTop + clientHeight - height - GAP;
            const top = fit ? Math.max(scrollTop + GAP, Math.min(code[0], lowest)) : Math.max(free, code[0]);
            const bottom = top + height;
            free = bottom + GAP;
            return { code, card: [top, bottom], loose };
          });
        },
        write: (places) =>
          places.forEach(({ code, card, loose }, i) => {
            (box.current!.children[i] as HTMLElement).style.top = `${card[0]}px`;
            (joins.current!.children[i] as SVGPathElement).style.setProperty("d", loose ? "none" : joined(code, card));
          }),
      });
    };
    placeRef.current = place;
    place();
    const resized = new ResizeObserver(place);
    [...box.current!.children].forEach((el) => resized.observe(el));
    return () => {
      resized.disconnect();
      placeRef.current = () => {};
    };
  }, [view, placeRef, lines, keys]);

  return createPortal(
    <>
      <svg ref={joins} aria-hidden width={JOIN} height={1} className="pointer-events-none absolute top-0 overflow-visible" style={{ left: -JOIN }}>
        {cards.map((c) => (
          <path key={c.key} data-step={c.color} className="cm-join" />
        ))}
      </svg>
      <div ref={box}>
        {cards.map((c) => (
          <div key={c.key} className="absolute inset-x-0 max-w-[420px] transition-[top] duration-200 ease-out-soft motion-reduce:transition-none">
            {c.node}
          </div>
        ))}
      </div>
    </>,
    host,
  );
}
