"use client";

import { useState, type ReactNode } from "react";
import { useApp } from "@/components/shell/app-state";
import { readTheme, saveTheme, type Theme } from "@/components/shell/theme";
import { Button } from "@/components/ui/button";
import { TabList, Tabs } from "@/components/ui/tabs";
import { Window } from "@/components/ui/window";
import { remote } from "@/lib/leetcode/remote";
import { LeetCodeError } from "@/lib/leetcode/error";
import { BackupList } from "./backup-list";

export function Settings({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Window title="Settings" open={open} onOpenChange={onOpenChange}>
      <div className="min-h-0 overflow-auto px-5 pb-6">
        <Section title="Backups" about="Everything you do is saved in this browser. The app backs it up every 30 minutes while you use it. Clearing this site's data in the browser removes the backups too, so save a file now and then.">
          <BackupList />
        </Section>
        <LeetCodeSection />
        <ClaudeSection />
        <Section title="Appearance" about="">
          <ThemePicker />
        </Section>
      </div>
    </Window>
  );
}

function Section({ title, about, children }: { title: string; about: ReactNode; children?: ReactNode }) {
  return (
    <section className="border-t border-line py-5 first:border-t-0">
      <h3 className="font-semibold">{title}</h3>
      {about && <p className="mt-1 max-w-[70ch] text-mute">{about}</p>}
      {children && <div className="mt-3">{children}</div>}
    </section>
  );
}

const Env = ({ lines }: { lines: string[] }) => (
  <pre className="mt-3 overflow-auto rounded-control bg-track px-3 py-2.5 font-mono text-small">{lines.join("\n")}</pre>
);

function LeetCodeSection() {
  const { status } = useApp();
  const [checking, setChecking] = useState(false);
  const [answer, setAnswer] = useState({ text: "", bad: false });

  const check = async () => {
    setChecking(true);
    setAnswer({ text: "", bad: false });
    try {
      const name = await remote.username();
      setAnswer(name ? { text: `Connected as ${name}.`, bad: false } : { text: new LeetCodeError("signed_out").message, bad: true });
    } catch (e) {
      setAnswer({ text: e instanceof LeetCodeError ? e.message : "Couldn't check. Try again.", bad: true });
    } finally {
      setChecking(false);
    }
  };

  if (status?.leetcode) {
    return (
      <Section title="LeetCode" about="Submit sends your code to LeetCode under your account, and Sync on the Tries screen brings back what you did there.">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={check} disabled={checking}>
            {checking ? "Checking" : "Check the connection"}
          </Button>
          <p role="status" className={answer.bad ? "text-bad" : "text-ok"}>{answer.text}</p>
        </div>
      </Section>
    );
  }
  return (
    <Section
      title="LeetCode"
      about="Not connected. You can still solve JavaScript problems here, and send those tries later. To connect, sign in at leetcode.com, open your browser's developer tools, open Application, then Cookies, and copy LEETCODE_SESSION and csrftoken into a file called .env.local in the app's folder. Then restart the app."
    >
      <Env lines={["LEETCODE_SESSION=", "LEETCODE_CSRF="]} />
      <p className="mt-2 max-w-[70ch] text-mute">Treat them like a password. LeetCode&apos;s terms don&apos;t allow automated access, so there is some risk to your account. The app only contacts LeetCode when you press something.</p>
    </Section>
  );
}

function ClaudeSection() {
  const { status } = useApp();
  if (status?.ai) return <Section title="Claude" about="Set up. When a submit fails, Claude looks for the line that caused it. Your code and the problem go to Anthropic only then, or when you ask for help." />;
  return (
    <Section title="Claude" about="Not set up. The hints written for 27 built-in problems still work. For help on your own code, put an API key from platform.claude.com in .env.local, then restart the app.">
      <Env lines={["ANTHROPIC_API_KEY="]} />
    </Section>
  );
}

function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(readTheme);
  return (
    <Tabs
      value={theme}
      onValueChange={(v: Theme) => {
        saveTheme(v);
        setTheme(v);
      }}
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
