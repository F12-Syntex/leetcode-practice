"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { useApp } from "./app-state";

/** A page: its part of the window bar, and the rest of the window for the content. */
export function Screen({ bar, children }: { bar?: ReactNode; children: ReactNode }) {
  const { broken } = useApp();
  return (
    <div className="grid min-h-0 min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[var(--spacing-bar)_minmax(0,1fr)]">
      <header className="window-drag flex min-w-0 items-center gap-2 pr-[calc(var(--window-buttons)+var(--spacing-gutter))] pl-gutter">{bar}</header>
      <main className="relative min-h-0 min-w-0 overflow-hidden rounded-tl-window bg-bg outline-1 outline-line max-md:rounded-none">
        {broken ? (
          <Message title="Your browser won't let this app save anything">
            <p>Private windows and blocked site data both cause this. Open the app in a normal window, then reload.</p>
            <p className="font-mono text-small">{broken}</p>
            <Button onClick={() => location.reload()}>Reload</Button>
          </Message>
        ) : (
          children
        )}
      </main>
    </div>
  );
}

/** Centred text for an empty or failed screen. */
export function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 px-6 pb-12 text-center text-mute" role="status">
      <h2 className="text-title font-semibold text-fg">{title}</h2>
      <div className="grid max-w-[46ch] justify-items-center gap-3">{children}</div>
    </div>
  );
}

export const BarTitle = ({ children }: { children: ReactNode }) => (
  <h1 className="mr-1 max-w-[40vw] shrink-0 truncate text-title font-semibold tracking-[-0.005em]">{children}</h1>
);
