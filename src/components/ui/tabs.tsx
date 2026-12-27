"use client";

import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

export const Tabs = Base.Root;
export const TabPanel = Base.Panel;

/** The row of tabs: one track with a thumb that slides to the open one. */
export function TabList({ tabs, label }: { label?: string; tabs: { value: string; label: ReactNode }[] }) {
  return (
    <Base.List aria-label={label} className="relative z-0 flex h-control flex-1 rounded-control bg-track p-[3px]">
      <Base.Indicator
        renderBeforeHydration
        className="absolute top-[3px] left-0 -z-1 h-[calc(var(--spacing-control)-6px)] w-(--active-tab-width) translate-x-(--active-tab-left) rounded-full bg-thumb shadow-thumb transition-[translate,width] duration-200 ease-slide"
      />
      {tabs.map((t) => (
        <Base.Tab key={t.value} value={t.value} className="h-full flex-1 rounded-full px-3 font-medium whitespace-nowrap text-mute transition-colors hover:text-fg data-active:text-fg">
          {t.label}
        </Base.Tab>
      ))}
    </Base.List>
  );
}
