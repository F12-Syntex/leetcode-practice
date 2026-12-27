"use client";

import { Suspense, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { useApp } from "./app-state";
import { SideBar, useLook, WindowButtons } from "./nav";

/** A page: the bar at the top, and the rest of the window for the content. */
export function Screen({ bar, children }: { bar?: ReactNode; children: ReactNode }) {
  const { broken } = useApp();
  const inside = useLook() === "toolbar";
  return (
    <div className="shell grid h-dvh bg-frame text-fg">
      <header className="col-span-full flex min-w-0 items-center gap-2 pr-2.5">
        <span className="brand flex w-(--rail) shrink-0 justify-center"><Logo /></span>
        <span className="shrink-0" />
        {inside ? <span className="flex-1 truncate text-mute">LeetCode Practice</span> : bar}
        <WindowButtons />
      </header>
      <Suspense><SideBar /></Suspense>
      <main className="panel relative min-h-0 min-w-0 bg-bg">
        {inside && <div className="flex min-w-0 items-center gap-2 border-b border-line pr-2 pl-gutter">{bar}</div>}
        <div className={inside ? "relative min-h-0 min-w-0" : "contents"}>
        {broken ? (
          <Message title="Your browser won't let this app save anything">
            <p>Private windows and blocked site data both cause this. Open the app in a normal window, then reload.</p>
            <p className="font-mono text-small">{broken}</p>
            <Button onClick={() => location.reload()}>Reload</Button>
          </Message>
        ) : (
          children
        )}
        </div>
      </main>
    </div>
  );
}

/** Centred text for an empty or failed screen. */
export function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid h-full place-content-center justify-items-center gap-3 px-6 pb-24 text-center text-mute" role="status">
      <h2 className="text-title font-semibold text-fg">{title}</h2>
      <div className="grid max-w-[46ch] justify-items-center gap-3">{children}</div>
    </div>
  );
}

export const BarTitle = ({ children }: { children: ReactNode }) => (
  <h1 className="mr-1 shrink-0 max-w-[40vw] truncate text-title font-semibold tracking-[-0.005em]">{children}</h1>
);
