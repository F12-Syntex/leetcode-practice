"use client";

import { MotionConfig } from "motion/react";
import { Suspense, useEffect, type ReactNode } from "react";
import { NewProblem } from "@/components/new/new-problem";
import { Settings } from "@/components/settings/settings";
import { TipProvider } from "@/components/ui/tip";
import { AppProvider, useApp } from "./app-state";
import { Dock } from "./dock";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <TipProvider>
        <AppProvider>
          {children}
          <Suspense>
            <Dock />
          </Suspense>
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

  return (
    <>
      <NewProblem open={open === "new"} onOpenChange={(o) => show(o ? "new" : null)} />
      <Settings open={open === "settings"} onOpenChange={(o) => show(o ? "settings" : null)} />
    </>
  );
}
