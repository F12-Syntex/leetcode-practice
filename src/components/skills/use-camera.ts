"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { panned, U, zoomed, type Camera, type View } from "./map-layout";

/** The strip at the bottom the dock covers, which framing leaves out. */
const DOCK = 88;
/** A press that moves less than this is a click. */
const SLOP = 5;

const measure = (el: HTMLElement): View => ({ w: el.clientWidth, h: el.clientHeight - DOCK });

/** Drag, wheel and pinch for the map. `frame` gives the view to show whenever the window changes size. */
export function useCamera(frame: (view: View) => Camera) {
  const box = useRef<HTMLDivElement>(null);
  const [cam, setCam] = useState<Camera | null>(null);
  const [flying, setFlying] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [square, setSquare] = useState<{ x: number; y: number } | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const start = useRef({ x: 0, y: 0 });
  const moved = useRef(false);
  const latestFrame = useRef(frame);
  useEffect(() => {
    latestFrame.current = frame;
  });

  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => {
      if (!el.clientWidth) return;
      setFlying(false);
      setCam(latestFrame.current(measure(el)));
    });
    observer.observe(el);
    // React's own wheel handler can't stop the page from zooming, so this one is added by hand.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const at = el.getBoundingClientRect();
      const amount = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1)));
      setFlying(false);
      setCam((c) => c && zoomed(c, Math.exp(-amount * 0.0016), e.clientX - at.left, e.clientY - at.top));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  }, []);

  const fly = useCallback(
    (to: (view: View, now: Camera) => Camera) => {
      setFlying(true);
      const view = measure(box.current!);
      setCam((c) => c && to(view, c));
    },
    [],
  );

  const end = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (!pointers.current.size) setDragging(false);
  };

  const handlers = {
    onPointerDown: (e: PointerEvent) => {
      if (e.button || (e.target as Element).closest("[data-controls]")) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.current.size > 1) return;
      moved.current = false;
      start.current = { x: e.clientX, y: e.clientY };
    },
    onPointerMove: (e: PointerEvent) => {
      const el = box.current!;
      const at = el.getBoundingClientRect();
      const before = pointers.current.get(e.pointerId);
      if (!before) {
        if (e.pointerType !== "mouse" || !cam) return;
        const snap = (v: number, offset: number) => Math.floor((v - offset) / cam.k / U) * U;
        const next = { x: snap(e.clientX - at.left, cam.x), y: snap(e.clientY - at.top, cam.y) };
        setSquare((s) => (s?.x === next.x && s.y === next.y ? s : next));
        return;
      }
      if (!moved.current) {
        if (Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) < SLOP && pointers.current.size < 2) return;
        moved.current = true;
        setDragging(true);
        setFlying(false);
        el.setPointerCapture(e.pointerId);
      }
      const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
      if (other) {
        const gap = (p: { x: number; y: number }) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
        const factor = gap({ x: e.clientX, y: e.clientY }) / gap(before);
        setCam((c) => c && zoomed(c, factor, other.x - at.left, other.y - at.top));
      } else {
        const [dx, dy] = [e.clientX - before.x, e.clientY - before.y];
        setCam((c) => c && panned(c, dx, dy, measure(el)));
      }
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
    onPointerLeave: () => setSquare(null),
    // Letting go after a drag isn't a click on whatever is underneath.
    onClickCapture: (e: React.MouseEvent) => {
      if (!moved.current) return;
      moved.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };

  return { box, cam, flying, dragging, square: dragging ? null : square, fly, handlers };
}
