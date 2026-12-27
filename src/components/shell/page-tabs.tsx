"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/components/ui/cx";
import { ClockCounterClockwiseIcon, CodeIcon, GearSixIcon, PlusIcon, TableIcon, TreeStructureIcon } from "@/components/ui/icons";
import { Logo } from "@/components/ui/logo";
import { SETTINGS, useApp, useSetting } from "./app-state";

/** The only navigation, and the window's title bar: one tab per page. A bar at the bottom on a phone. */
export function PageTabs() {
  const path = usePathname();
  const { library, show } = useApp();
  const [last] = useSetting<string | null>(SETTINGS.lastOpened, null);
  const due = library?.due.length ?? 0;
  // After removing the last problem it may no longer exist, so fall back to the next one in the tree.
  const code = last && library?.bySlug.has(last) ? last : (library?.next?.slug ?? last ?? "two-sum");

  const tabs = [
    { href: "/", label: "Problems", icon: TableIcon, on: path === "/" },
    { href: "/tries", label: "Tries", icon: ClockCounterClockwiseIcon, on: path === "/tries" },
    { href: "/skills", label: "Skills", icon: TreeStructureIcon, on: path === "/skills" },
    { href: `/problems/${code}`, label: "Code", icon: CodeIcon, on: path.startsWith("/problems/") },
    { href: "/settings", label: "Settings", icon: GearSixIcon, on: path === "/settings" },
  ];

  return (
    <nav
      aria-label="Main"
      className="window-drag relative z-10 flex min-w-0 items-end border-line pr-(--window-buttons) pl-gutter max-md:order-last max-md:items-center max-md:justify-around max-md:border-t max-md:px-2 max-md:pt-1.5 max-md:pb-[max(6px,env(safe-area-inset-bottom))] md:border-b"
    >
      <span className="mr-5 flex h-full shrink-0 items-center max-md:hidden">
        <Logo />
      </span>
      {tabs.map(({ href, label, icon: Icon, on }) => (
        <Link
          key={label}
          href={href}
          title={label}
          prefetch={label !== "Code"}
          aria-current={on ? "page" : undefined}
          className={cx(
            "relative flex h-10 shrink-0 items-center gap-2 px-3.5 font-medium whitespace-nowrap transition-colors focus-visible:rounded-xl focus-visible:-outline-offset-4 max-md:size-11 max-md:justify-center max-md:rounded-full max-md:px-0",
            on ? "page-tab text-fg max-md:bg-accent max-md:text-on-accent" : "text-mute hover:text-fg",
          )}
        >
          <Icon size={16} className="max-md:size-5" />
          <span className={cx("max-md:sr-only", !on && "max-lg:sr-only")}>{label}</span>
          {label === "Problems" && due > 0 && (
            <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-bad px-1 text-tiny font-semibold text-on-bad tabular-nums max-md:absolute max-md:-top-0.5 max-md:-right-0.5">
              {due}
              <span className="sr-only"> to redo</span>
            </span>
          )}
        </Link>
      ))}
      <button
        type="button"
        onClick={() => show("new")}
        aria-haspopup="dialog"
        aria-label="New problem"
        title="New problem (Ctrl K)"
        className="mb-1 ml-1 grid size-control shrink-0 place-items-center rounded-full text-mute transition-colors hover:bg-active hover:text-fg max-md:m-0 max-md:size-11"
      >
        <PlusIcon size={16} className="max-md:size-5" />
      </button>
    </nav>
  );
}
