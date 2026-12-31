"use client";

import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";

export const Tabs = Base.Root;
export const TabPanel = Base.Panel;

interface TabListProps {
  label?: string;
  tabs: { value: string; label: ReactNode }[];
}

/** The row of tabs: one track with a thumb that slides to the open one. */
export function TabList({ tabs, label }: TabListProps) {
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

/** Tabs inside a small card: just the words, as wide as they need to be. */
export const QuietTabList = ({ tabs, label }: TabListProps) => (
  <Base.List aria-label={label} className="-mx-2 flex flex-wrap">
    {tabs.map((t) => (
      <Base.Tab key={t.value} value={t.value} className="h-7 rounded-full px-2 text-small font-medium whitespace-nowrap text-mute transition-colors hover:text-fg data-active:bg-active data-active:px-2.5 data-active:text-fg">
        {t.label}
      </Base.Tab>
    ))}
  </Base.List>
);
