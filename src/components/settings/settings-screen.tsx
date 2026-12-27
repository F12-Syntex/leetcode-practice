"use client";

import { useSyncExternalStore } from "react";
import { useApp } from "@/components/shell/app-state";
import { PageTitle, Screen } from "@/components/shell/screen";
import { readTheme, saveTheme, watchTheme, type Theme } from "@/components/shell/theme";
import { Logo } from "@/components/ui/logo";
import { TabList, Tabs } from "@/components/ui/tabs";
import { AiBox } from "./ai-box";
import { BackupBox } from "./backup-box";
import { LeetCodeBox } from "./leetcode-box";
import { Box, SettingsMap } from "./map";

export function SettingsScreen() {
  const { status } = useApp();
  // Until the server has answered, nothing is called missing.
  const noLeetCode = !!status && status.leetcode !== "ready";
  const noAi = !!status && !status.ai;
  return (
    <Screen>
      <PageTitle>Settings</PageTitle>
      <div className="h-full overflow-auto">
        <SettingsMap
          app={
            <Box title="Redo for LeetCode" icon={<span className="text-fg"><Logo size={20} /></span>}>
              <p className="text-mute">Everything you do is kept on this computer. Automatic follows its light or dark mode.</p>
              <ThemePicker />
            </Box>
          }
          places={[
            { name: "leetcode", sends: "Your code, when you press Submit", off: noLeetCode, box: <LeetCodeBox off={noLeetCode} /> },
            { name: "ai", sends: "The problem and your code, for AI help", off: noAi, box: <AiBox off={noAi} /> },
            { name: "backups", sends: "Everything, every 30 minutes", box: <BackupBox /> },
          ]}
        />
      </div>
    </Screen>
  );
}

function ThemePicker() {
  // The server can't know the theme, so it draws the default and the browser corrects it.
  const theme = useSyncExternalStore(watchTheme, readTheme, () => "system" as const);
  return (
    <Tabs value={theme} onValueChange={(v: Theme) => saveTheme(v)} className="flex max-w-[340px]">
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
