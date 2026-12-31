"use client";

import type { EditorView } from "@codemirror/view";
import { useEffect, useRef, type RefObject } from "react";
import { cardSpot, type Span } from "@/lib/card-spot";
import type { Card } from "./margin";

/** How wide it always is, and how much editor there has to be for it. With less it goes between the lines. */
export const FLOAT = 400;
export const FLOAT_FROM = 820;
/** From the edge of the editor. */
export const EDGE = 14;

/** One card over the empty space right of the code. It follows its lines, and always stays in sight. */
export function Float({ view, card, placeRef }: { view: RefObject<EditorView | null>; card: Card; placeRef: RefObject<() => void> }) {
  const box = useRef<HTMLDivElement>(null);
  /** Its top, counted from the start of the code. */
  const spot = useRef<number | null>(null);
  const { line, to, loose } = card;

  useEffect(() => {
    const v = view.current;
    const el = box.current;
    if (!v || !el) return;
    const seen = (): Span => {
      const find = v.dom.querySelector<HTMLElement>(".cm-panels-top")?.offsetHeight ?? 0;
      return [v.scrollDOM.scrollTop + find, v.scrollDOM.scrollTop + v.scrollDOM.clientHeight];
    };
    /** Keeps to its spot, or to the nearest one that can be seen. */
    const follow = () => {
      const [top, bottom] = seen();
      const at = Math.max(top + 10, Math.min(spot.current ?? top, bottom - el.offsetHeight - 10));
      el.style.top = `${at - v.scrollDOM.scrollTop}px`;
      el.style.visibility = "visible";
    };
    const place = () =>
      v.requestMeasure({
        key: box,
        read: () => {
          // What isn't about any lines stays where it is.
          if (loose) return spot.current;
          const { doc } = v.state;
          const span = (from: number, last: number): Span => {
            const at = (n: number) => v.lineBlockAt(doc.line(Math.max(1, Math.min(n, doc.lines))).from);
            return [at(from).top + v.documentPadding.top, at(last).bottom + v.documentPadding.top];
          };
          const start = el.offsetLeft - (v.scrollDOM.querySelector<HTMLElement>(".cm-gutters")?.offsetWidth ?? 0);
          const long: Span[] = [];
          for (let n = 1; n <= doc.lines; n++) if (doc.line(n).length * v.defaultCharacterWidth > start) long.push(span(n, n));
          return cardSpot({ own: span(line, to), height: el.offsetHeight, room: seen(), long });
        },
        write: (top) => {
          spot.current = top;
          follow();
        },
      });
    let still: ReturnType<typeof setTimeout>;
    const scrolled = () => {
      follow();
      clearTimeout(still);
      still = setTimeout(place, 140);
    };
    placeRef.current = place;
    place();
    const resized = new ResizeObserver(place);
    resized.observe(el);
    resized.observe(v.scrollDOM);
    v.scrollDOM.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      clearTimeout(still);
      resized.disconnect();
      v.scrollDOM.removeEventListener("scroll", scrolled);
      placeRef.current = () => {};
    };
  }, [view, placeRef, line, to, loose]);

  return (
    <div ref={box} className="cm-float invisible absolute z-60 grid max-h-[calc(100%-20px)] grid-rows-[minmax(0,1fr)]" style={{ width: FLOAT, right: EDGE + 8 }}>
      {card.node}
    </div>
  );
}
