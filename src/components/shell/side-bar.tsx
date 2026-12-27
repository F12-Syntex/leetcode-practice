"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui/cx";
import { ClockCounterClockwiseIcon, CodeIcon, GearSixIcon, PlusIcon, TableIcon, TreeStructureIcon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { SETTINGS, useApp, useSetting } from "./app-state";

const ITEM =
  "relative flex h-9 items-center gap-2.5 rounded-full px-2.5 font-medium transition-colors max-lg:size-10 max-lg:justify-center max-lg:px-0 max-md:size-11";
const NAME = "relative max-lg:sr-only";

/** The only navigation. Names beside the icons, icons alone in a narrow window, and a bar at the bottom on a phone. */
export function SideBar() {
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
    { href: "/settings", label: "Settings", icon: GearSixIcon, on: path === "/settings" },
  ];

  return (
    <nav
      aria-label="Main"
      className="window-drag flex min-h-0 flex-col gap-1 px-3 pb-3 max-lg:items-center max-md:order-last max-md:flex-row max-md:justify-around max-md:border-t max-md:border-line max-md:px-2 max-md:pt-1.5 max-md:pb-[max(6px,env(safe-area-inset-bottom))]"
    >
      <span className="flex h-bar shrink-0 items-center px-[7px] max-md:hidden">
        <Logo />
      </span>
      <button
        type="button"
        onClick={() => show("new")}
        aria-haspopup="dialog"
        title="New problem (Ctrl K)"
        className={cx(ITEM, "mb-2 bg-control shadow-control hover:bg-hover max-md:order-last max-md:mb-0")}
      >
        <PlusIcon size={20} />
        <span className={NAME}>New</span>
      </button>
      {items.map(({ href, label, icon: Icon, on }) => (
        <Link
          key={label}
          href={href}
          title={label}
          prefetch={label !== "Code"}
          aria-current={on ? "page" : undefined}
          className={cx(ITEM, on ? "text-on-accent" : "text-mute hover:bg-active hover:text-fg", label === "Settings" && "md:mt-auto")}
        >
          {on && <motion.span layoutId="page" transition={{ type: "spring", bounce: 0.1, duration: 0.3 }} className="absolute inset-0 bg-accent" style={{ borderRadius: 22 }} />}
          <Icon size={20} className="relative" />
          <span className={NAME}>{label}</span>
          {label === "Problems" && due > 0 && (
            <span className="relative ml-auto grid h-[18px] min-w-[18px] place-items-center rounded-full bg-bad px-1 text-tiny font-semibold text-on-bad tabular-nums max-lg:absolute max-lg:-top-0.5 max-lg:-right-0.5">
              {due}
              <span className="sr-only"> to redo</span>
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}
