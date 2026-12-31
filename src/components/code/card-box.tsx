"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** The card that opens beside some lines. It looks the same over the code as between its lines. `showing` changes with what is in it. */
export function CardBox({ label, showing, children }: { label: string; showing: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  // Among the lines it has to be scrolled to. Over the code it places itself.
  useEffect(() => {
    if (box.current?.closest(".cm-float")) return;
    const timer = setTimeout(() => box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 80);
    return () => clearTimeout(timer);
  }, [showing]);
  return (
    <section
      ref={box}
      aria-label={label}
      className="m-px max-w-[560px] overflow-y-auto rounded-[14px] bg-pop font-sans text-body leading-[1.5] whitespace-normal shadow-float in-[.cm-note]:my-2 in-[.cm-note]:shadow-control"
    >
      {children}
    </section>
  );
}
