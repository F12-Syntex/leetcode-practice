"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui/cx";
import { ClockCounterClockwiseIcon, CodeIcon, PlusIcon, TableIcon, TreeStructureIcon } from "@/components/ui/icons";
import { SETTINGS, useApp, useSetting } from "./app-state";

const ITEM = "relative grid min-w-[62px] justify-items-center gap-0.5 rounded-[14px] px-2.5 pt-[7px] pb-[5px] text-tiny font-medium transition-colors max-md:min-w-0 max-md:flex-1 max-md:px-2";

/** The only navigation. It floats over every screen, so each screen leaves room under its last line. */
export function Dock() {
  const path = usePathname();
  const { library, show } = useApp();
  const [last] = useSetting<string | null>(SETTINGS.lastOpened, null);
  const due = library?.due.length ?? 0;
  // After removing the last problem it may no longer exist, so fall back to the next one in the tree.
  const code = last && library?.bySlug.has(last) ? last : (library?.next?.slug ?? last ?? "two-sum");

  const items = [
    { href: "/", label: "Problems", icon: TableIcon, on: path === "/" },
    { href: "/tries", label: "Tries", icon: ClockCounterClockwiseIcon, on: path === "/tries" },
    { href: "/skills", label: "Skills", icon: TreeStructureIcon, on: path === "/skills" },
    { href: `/problems/${code}`, label: "Code", icon: CodeIcon, on: path.startsWith("/problems/") },
  ];

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-[max(16px,env(safe-area-inset-bottom))] left-1/2 z-20 flex -translate-x-1/2 gap-0.5 rounded-dock bg-glass p-[5px] shadow-float backdrop-blur-[22px] backdrop-saturate-[1.7] max-md:bottom-[max(10px,env(safe-area-inset-bottom))] max-md:w-[min(380px,calc(100vw-20px))]"
    >
      {items.map(({ href, label, icon: Icon, on }) => (
        <Link key={label} href={href} prefetch={label !== "Code"} aria-current={on ? "page" : undefined} className={cx(ITEM, on ? "text-accent" : "text-mute hover:text-fg")}>
          {on && <motion.span layoutId="dock" transition={{ type: "spring", bounce: 0.18, duration: 0.35 }} className="absolute inset-0 bg-tint" style={{ borderRadius: 14 }} />}
          <span className="relative">
            <Icon size={20} />
            {label === "Problems" && due > 0 && (
              <span className="absolute -top-1 left-[13px] grid h-4 min-w-4 place-items-center rounded-full bg-bad px-1 text-tiny font-semibold text-on-bad tabular-nums ring-2 ring-pop">
                {due}
                <span className="sr-only"> to redo</span>
              </span>
            )}
          </span>
          <span className="relative">{label}</span>
        </Link>
      ))}
      <span className="mx-[5px] my-[9px] w-px bg-line" aria-hidden />
      <button type="button" onClick={() => show("new")} aria-haspopup="dialog" className={cx(ITEM, "bg-accent text-on-accent hover:bg-accent-press")}>
        <PlusIcon size={20} />
        New
      </button>
    </nav>
  );
}
