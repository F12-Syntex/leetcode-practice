"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { store } from "@/components/shell/app-state";

const TICK_MS = 1_000;
const SAVE_EVERY_MS = 5_000;
/** With no key or pointer for this long, you've walked away and the clock waits. */
const AWAY_MS = 5 * 60_000;

/** Time spent on a problem: only while the page is showing and you're there. Survives a reload. */
export function useActiveTime(slug: string) {
  const [ms, setMs] = useState(0);
  const total = useRef(0);
  const unsaved = useRef(0);

  const save = useCallback(async () => {
    const more = unsaved.current;
    if (!more) return;
    unsaved.current = 0;
    await store.updateSession(slug, (s) => ({ activeMs: s.activeMs + more }));
  }, [slug]);

  useEffect(() => {
    let lastSeen = Date.now();
    let lastTick = Date.now();
    let live = true;
    void store.session(slug).then((s) => {
      if (!live) return;
      total.current = (s?.activeMs ?? 0) + unsaved.current;
      setMs(total.current);
    });

    const seen = () => (lastSeen = Date.now());
    const timer = setInterval(() => {
      const now = Date.now();
      // A sleeping laptop wakes up with one long gap, which wasn't practice.
      const passed = Math.min(now - lastTick, 2 * TICK_MS);
      lastTick = now;
      if (document.visibilityState !== "visible" || now - lastSeen > AWAY_MS) return;
      total.current += passed;
      unsaved.current += passed;
      setMs(total.current);
      if (unsaved.current >= SAVE_EVERY_MS) void save();
    }, TICK_MS);
    const hide = () => void save();
    for (const e of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(e, seen, { passive: true });
    addEventListener("pagehide", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      live = false;
      clearInterval(timer);
      for (const e of ["pointermove", "pointerdown", "keydown", "wheel"]) removeEventListener(e, seen);
      removeEventListener("pagehide", hide);
      document.removeEventListener("visibilitychange", hide);
      void save();
    };
  }, [slug, save]);

  /** Starts again from zero, after a solve. */
  const reset = useCallback(async () => {
    total.current = 0;
    unsaved.current = 0;
    setMs(0);
    await store.updateSession(slug, () => ({ activeMs: 0, usedHelp: false }));
  }, [slug]);

  const read = useCallback(() => total.current, []);
  return { ms, read, reset, save };
}
