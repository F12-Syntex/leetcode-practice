"use client";

import { useSyncExternalStore } from "react";
import { BarTitle, Screen } from "@/components/shell/screen";
import { readTheme, saveTheme, watchTheme, type Theme } from "@/components/shell/theme";
import { TabList, Tabs } from "@/components/ui/tabs";
import { AiSection } from "./ai-section";
import { BackupList } from "./backup-list";
import { LeetCodeSection } from "./leetcode-section";
import { Section } from "./section";

export function SettingsScreen() {
  return (
    <Screen
      bar={
        <>
          <BarTitle>Settings</BarTitle>
          <span className="flex-1" />
        </>
      }
    >
      <div className="h-full overflow-auto">
        <div className="mx-auto max-w-[1080px] px-8 pb-28 max-md:px-[18px]">
          <AiSection />
          <LeetCodeSection />
          <Section title="Backups" about="Everything you do is saved in this browser. The app backs it up every 30 minutes while you use it. Clearing this site's data in the browser removes the backups too, so save a file now and then.">
            <BackupList />
          </Section>
          <Section title="Appearance" about="Automatic follows your computer.">
            <ThemePicker />
          </Section>
        </div>
      </div>
    </Screen>
  );
}

function ThemePicker() {
  // The server can't know the theme, so it draws the default and the browser corrects it.
  const theme = useSyncExternalStore(watchTheme, readTheme, () => "system" as const);
  return (
    <Tabs
      value={theme}
      onValueChange={(v: Theme) => saveTheme(v)}
      className="flex max-w-[340px]"
    >
      <TabList
        label="Appearance"
        tabs={[
          { value: "system", label: "Automatic" },
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ]}
      />
    </Tabs>
  );
}
