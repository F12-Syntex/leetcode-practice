"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Button, iconButtonClass } from "@/components/ui/button";
import { GearSixIcon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { useApp } from "./app-state";

/** A page: the bar at the top, and the rest of the window for the content. */
export function Screen({ bar, children }: { bar?: ReactNode; children: ReactNode }) {
  const { broken } = useApp();
  return (
    <div className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[56px_minmax(0,1fr)]">
      <header className="flex min-w-0 items-center gap-2 border-b border-line bg-bg pr-2.5 pl-4">
        <Logo />
        {bar}
        <Suspense fallback={<Gear />}>
          <GearHere />
        </Suspense>
      </header>
      <main className="relative min-h-0 min-w-0">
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

const Gear = ({ here = false }: { here?: boolean }) => (
  <Link href="/settings" aria-label="Settings" title="Settings" aria-current={here ? "page" : undefined} className={iconButtonClass(here ? "bg-tint text-accent" : undefined)}>
    <GearSixIcon size={18} />
  </Link>
);

/** On its own because the path isn't known until the page is asked for. */
const GearHere = () => <Gear here={usePathname() === "/settings"} />;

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
  <h1 className="truncate text-title font-semibold tracking-[-0.005em]">{children}</h1>
);
