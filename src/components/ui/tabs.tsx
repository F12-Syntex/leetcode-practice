"use client";

import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { cx } from "./cx";

export const Tabs = Base.Root;
export const TabPanel = Base.Panel;

/** The row of tabs: one track with a thumb that slides to the open one. A `still` one doesn't slide, for places that move around. */
export function TabList({ tabs, label, still }: { label?: string; still?: boolean; tabs: { value: string; label: ReactNode }[] }) {
  return (
    <Base.List aria-label={label} className="relative z-0 flex h-control flex-1 rounded-control bg-track p-[3px]">
      {!still && <Base.Indicator
        renderBeforeHydration
        className="absolute top-[3px] left-0 -z-1 h-[calc(var(--spacing-control)-6px)] w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-thumb shadow-thumb transition-[translate,width] duration-200 ease-slide"
      />}
      {tabs.map((t) => (
        <Base.Tab key={t.value} value={t.value} className={cx("h-full flex-1 rounded-full font-medium whitespace-nowrap text-mute transition-colors hover:text-fg data-active:text-fg", still ? "px-1.5 data-active:bg-thumb data-active:shadow-thumb" : "px-3")}>
          {t.label}
        </Base.Tab>
      ))}
    </Base.List>
  );
}
