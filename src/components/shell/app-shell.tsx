"use client";

import { MotionConfig } from "motion/react";
import { Suspense, useEffect, type ReactNode } from "react";
import { NewProblem } from "@/components/new/new-problem";
import { TipProvider } from "@/components/ui/tip";
import { AppProvider, useApp } from "./app-state";
import { SideBar } from "./side-bar";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <TipProvider>
        <AppProvider>
          <div className="grid h-dvh grid-cols-[184px_minmax(0,1fr)] bg-frame max-lg:grid-cols-[64px_minmax(0,1fr)] max-md:grid-cols-[minmax(0,1fr)] max-md:grid-rows-[minmax(0,1fr)_auto]">
            <Suspense fallback={<div />}>
              <SideBar />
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

