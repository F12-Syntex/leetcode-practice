"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { store } from "@/components/shell/app-state";
import { CodingClock } from "@/lib/coding-clock";

const TICK_MS = 1_000;
const SAVE_EVERY_MS = 5_000;
const MODIFIERS = ["Control", "Shift", "Alt", "Meta"];

/** The code itself, not a note or a step between its lines. */
const inCode = (e: Event) => e.target instanceof Element && e.target.classList.contains("cm-content");

/** Time spent writing code for a problem. Reading, lessons, runs and other windows don't count. Survives a reload. */
export function useCodingTime(slug: string) {
  const [shown, setShown] = useState({ ms: 0, going: false });
  /** Counted before this visit. */
  const before = useRef(0);
  const saved = useRef(0);
  const [clock] = useState(() => new CodingClock());

  const show = useCallback(() => {
    const next = { ms: before.current + clock.total, going: clock.going(Date.now()) };
    setShown((now) => (now.ms === next.ms && now.going === next.going ? now : next));
  }, [clock]);

  const save = useCallback(async () => {
    const more = clock.total - saved.current;
    if (!more) return;
    saved.current = clock.total;
    await store.updateSession(slug, (s) => ({ activeMs: s.activeMs + more }));
  }, [slug, clock]);

  const stop = useCallback(() => {
    clock.stop(Date.now());
    show();
    void save();
  }, [clock, show, save]);

  useEffect(() => {
    let live = true;
    void store.session(slug).then((s) => {
      if (!live) return;
      before.current = Math.max(0, (s?.activeMs ?? 0) - saved.current);
      show();
    });

    const typed = (e: Event) => {
      if (!inCode(e)) return;
      // Ctrl Enter runs the code, and Ctrl C only copies it.
      if (e instanceof KeyboardEvent && (e.ctrlKey || e.metaKey || MODIFIERS.includes(e.key))) return;
      clock.typed(Date.now());
      show();
    };
    const left = (e: Event) => inCode(e) && stop();
    const timer = setInterval(() => {
      clock.advance(Date.now());
      show();
      if (clock.total - saved.current >= SAVE_EVERY_MS) void save();
    }, TICK_MS);
    // Phones may send only "input".
    addEventListener("keydown", typed);
    addEventListener("input", typed);
    addEventListener("focusout", left);
    addEventListener("pagehide", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      live = false;
      clearInterval(timer);
      removeEventListener("keydown", typed);
      removeEventListener("input", typed);
      removeEventListener("focusout", left);
      removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", stop);
      clock.stop(Date.now());
      void save();
    };
  }, [slug, clock, show, save, stop]);

  /** Starts again from zero, after a solve. */
  const reset = useCallback(async () => {
    before.current = 0;
    saved.current = 0;
    clock.reset();
    show();
    await store.updateSession(slug, () => ({ activeMs: 0, usedHelp: false }));
  }, [slug, clock, show]);

  const read = useCallback(() => before.current + clock.total, [clock]);
  return { ...shown, read, reset, save, stop };
}
