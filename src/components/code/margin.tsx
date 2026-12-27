"use client";

import type { EditorView } from "@codemirror/view";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/** Something that belongs to a line: beside it when there is room, above it when there isn't. */
export interface Card {
  key: string;
  line: number;
  node: ReactNode;
}

const GAP = 14;

/** The cards beside the code. Each starts level with its line, unless the one before is in the way. */
export function Margin({ view, host, cards, placeRef }: { view: RefObject<EditorView | null>; host: HTMLElement; cards: Card[]; placeRef: RefObject<() => void> }) {
  const box = useRef<HTMLDivElement>(null);
  const lines = cards.map((c) => c.line).join();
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
          return [...(box.current?.children ?? [])].map((el, i) => {
            const line = Math.min(Number(lines.split(",")[i]), v.state.doc.lines);
            const top = Math.max(free, v.lineBlockAt(v.state.doc.line(line).from).top + v.documentPadding.top);
            free = top + (el as HTMLElement).offsetHeight + GAP;
            return top;
          });
        },
        write: (tops) => tops.forEach((top, i) => ((box.current!.children[i] as HTMLElement).style.top = `${top}px`)),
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
    <div ref={box}>
      {cards.map((c) => (
        <div key={c.key} className="absolute inset-x-0 transition-[top] duration-200 ease-out-soft">
          {c.node}
        </div>
      ))}
    </div>,
    host,
  );
}
