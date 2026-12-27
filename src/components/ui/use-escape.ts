"use client";

import { useEffect, useRef } from "react";

interface Open {
  close: () => void;
  /** Whether Esc means this, from where the focus is. */
  when?: (focused: Element | null) => boolean;
}

/** Everything Esc can close, the last one opened at the end. */
const open: { current: Open }[] = [];
/** A menu or a window closes itself, and then Esc is used up. */
let taken = false;

const before = (e: KeyboardEvent) => {
  if (e.key === "Escape") taken = document.querySelector("[data-popup-open], [role=dialog]") !== null;
};
const after = (e: KeyboardEvent) => {
  if (e.key !== "Escape" || e.defaultPrevented || taken) return;
  const top = open.findLast(({ current: { when } }) => !when || when(document.activeElement));
  if (!top) return;
  e.preventDefault();
  top.current.close();
};

/** Lets Esc close something. With several open, the one opened last goes first. */
export function useEscape(isOpen: boolean, close: () => void, when?: Open["when"]) {
  const mine = useRef<Open>({ close, when });
  useEffect(() => {
    mine.current = { close, when };
  });
  useEffect(() => {
    if (!isOpen) return;
    if (!open.length) {
      addEventListener("keydown", before, true);
      addEventListener("keydown", after);
    }
    open.push(mine);
    return () => {
      open.splice(open.indexOf(mine), 1);
      if (open.length) return;
      removeEventListener("keydown", before, true);
      removeEventListener("keydown", after);
    };
  }, [isOpen]);
}
