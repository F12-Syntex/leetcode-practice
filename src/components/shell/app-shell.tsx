"use client";

import { MotionConfig } from "motion/react";
import { Suspense, useEffect, type ReactNode } from "react";
import { NewProblem } from "@/components/new/new-problem";
import { TipProvider } from "@/components/ui/tip";
import { AppProvider, useApp } from "./app-state";
import { PageTabs } from "./page-tabs";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <TipProvider>
        <AppProvider>
          <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[var(--spacing-bar)_minmax(0,1fr)] bg-frame max-md:grid-rows-[minmax(0,1fr)_auto] max-md:pt-[env(titlebar-area-height,0px)]">
            {/* The tabs are at the bottom of a narrow window, so the desktop app needs a bar for its buttons. */}
            <div aria-hidden className="window-drag fixed inset-x-0 top-0 h-[env(titlebar-area-height,0px)] md:hidden" />
            <Suspense fallback={<div />}>
              <PageTabs />
            </Suspense>
            {children}
          </div>
          <Windows />
        </AppProvider>
      </TipProvider>
    </MotionConfig>
  );
}

function Windows() {
  const { window: open, show } = useApp();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      show("new");
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [show]);

  return <NewProblem open={open === "new"} onOpenChange={(o) => show(o ? "new" : null)} />;
}

