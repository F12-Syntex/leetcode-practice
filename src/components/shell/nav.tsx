"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { cx } from "@/components/ui/cx";
import { ClockCounterClockwiseIcon, CodeIcon, GearSixIcon, PlusIcon, TableIcon, TreeStructureIcon } from "@/components/ui/icons";
import { SETTINGS, useApp, useSetting } from "./app-state";

export type NavKind = "side" | "dock" | "tabs";
const none = () => () => {};
export const useNavKind = () => useSyncExternalStore(none, () => (document.documentElement.dataset.nav ?? "side") as NavKind, () => "side" as NavKind);

export const useLook = () => useSyncExternalStore(none, () => document.documentElement.dataset.v ?? "", () => "");

function usePages() {
  const path = usePathname();
  const { library } = useApp();
  const [last] = useSetting<string | null>(SETTINGS.lastOpened, null);
  // After removing the last problem it may no longer exist, so fall back to the next one in the tree.
  const code = last && library?.bySlug.has(last) ? last : (library?.next?.slug ?? last ?? "two-sum");
  return {
    due: library?.due.length ?? 0,
    pages: [
      { href: "/", label: "Problems", icon: TableIcon, on: path === "/" },
      { href: "/tries", label: "Tries", icon: ClockCounterClockwiseIcon, on: path === "/tries" },
      { href: "/skills", label: "Skills", icon: TreeStructureIcon, on: path === "/skills" },
      { href: `/problems/${code}`, label: "Code", icon: CodeIcon, on: path.startsWith("/problems/") },
      { href: "/settings", label: "Settings", icon: GearSixIcon, on: path === "/settings" },
    ],
  };
}

const Due = ({ due, className }: { due: number; className?: string }) =>
  due > 0 && (
    <span className={cx("grid h-4 min-w-4 place-items-center rounded-full bg-bad px-1 text-[10.5px] font-semibold text-on-bad tabular-nums", className)}>
      {due}
      <span className="sr-only"> to redo</span>
    </span>
  );

const CIRCLE = "relative grid size-10 place-items-center rounded-full transition-colors";

const Item = ({ label, on, icon: Icon, due = 0 }: { label: string; on?: boolean; icon: typeof PlusIcon; due?: number }) => (
  <>
    <span data-on={on || undefined} className={cx("nav-dot", CIRCLE, on ? "bg-accent text-on-accent" : label === "New" ? "bg-control text-fg shadow-control group-hover:bg-hover" : "group-hover:bg-active")}>
      <Icon size={20} />
      <Due due={due} className="nav-due absolute -top-0.5 -right-0.5" />
    </span>
    <span className="nav-label">{label}</span>
  </>
);

export function SideBar() {
  const { pages, due } = usePages();
  const { show, library } = useApp();
  const row = "nav-item group relative grid justify-items-center gap-[3px] text-tiny font-medium";
  const page = (p: (typeof pages)[number]) => (
    <Link key={p.label} href={p.href} aria-label={p.label} prefetch={p.label !== "Code"} aria-current={p.on ? "page" : undefined} className={cx(row, p.on ? "text-fg" : "text-mute hover:text-fg")}>
      <Item {...p} due={p.label === "Problems" ? due : 0} />
    </Link>
  );
  return (
    <nav aria-label="Main" className="flex flex-col items-center gap-3 pt-2 pb-3">
      <button type="button" aria-label="New problem" onClick={() => show("new")} aria-haspopup="dialog" className={cx(row, "nav-new text-mute hover:text-fg")}>
        <Item label="New" icon={PlusIcon} />
      </button>
      <div className="nav-group flex flex-col items-center gap-3">{pages.slice(0, 4).map(page)}</div>
      <div className="due-list mt-5 gap-0.5">
        <p className="px-3 pb-1 text-small text-mute">To redo now</p>
        {library?.due.slice(0, 6).map((r) => (
          <Link key={r.slug} href={`/problems/${r.slug}`} prefetch={false} title={r.title} className="block h-8 truncate rounded-full px-3 leading-8 text-soft hover:bg-active hover:text-fg">{r.title}</Link>
        ))}
      </div>
      <span className="flex-1" />
      {page(pages[4])}
    </nav>
  );
}

export function RoundDock() {
  const { pages, due } = usePages();
  const { show } = useApp();
  return (
    <nav aria-label="Main" className="fixed bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-1.5 rounded-full bg-glass p-1.5 shadow-float backdrop-blur-[22px]">
      {pages.map(({ href, label, icon: Icon, on }) => (
        <Link key={label} href={href} title={label} aria-label={label} aria-current={on ? "page" : undefined} className={cx(CIRCLE, "size-11", on ? "bg-accent text-on-accent" : "text-mute hover:bg-active hover:text-fg")}>
          <Icon size={21} />
          {label === "Problems" && <Due due={due} className="absolute top-0 right-0 ring-2 ring-pop" />}
        </Link>
      ))}
      <button type="button" title="New problem" aria-label="New problem" onClick={() => show("new")} className={cx(CIRCLE, "size-11 bg-control text-fg shadow-control hover:bg-hover")}>
        <PlusIcon size={21} />
      </button>
    </nav>
  );
}

export function BarTabs() {
  const { pages, due } = usePages();
  const { show } = useApp();
  return (
    <nav aria-label="Main" className="mr-2 flex h-full shrink-0 items-center gap-0.5">
      {pages.map(({ href, label, on }) => (
        <Link key={label} href={href} aria-current={on ? "page" : undefined} className={cx("flex h-8 items-center gap-1.5 rounded-full px-3 font-medium transition-colors", on ? "bg-accent text-on-accent" : "text-mute hover:bg-active hover:text-fg")}>
          {label}
          {label === "Problems" && <Due due={due} />}
        </Link>
      ))}
      <button type="button" aria-label="New problem" title="New problem" onClick={() => show("new")} className="ml-1 grid size-8 place-items-center rounded-full bg-control shadow-control hover:bg-hover">
        <PlusIcon size={17} />
      </button>
    </nav>
  );
}

/** Stands in for the buttons Windows draws. */
export const WindowButtons = () => (
  <span aria-hidden className="-mr-2.5 ml-1 flex h-12 shrink-0 text-fg">
    {["M0 5.5h10", "M.5.5h9v9h-9z", "M0 0l10 10M10 0L0 10"].map((d) => (
      <span key={d} className="grid w-[46px] place-items-center"><svg width="10" height="10" fill="none" stroke="currentColor"><path d={d} /></svg></span>
    ))}
  </span>
);
