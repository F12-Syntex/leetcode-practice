"use client";

import { useState, type ReactNode } from "react";
import { useApp } from "@/components/shell/app-state";
import { readTheme, saveTheme, type Theme } from "@/components/shell/theme";
import { Button, buttonClass } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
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

  if (status?.leetcode === "ready") {
    return (
      <Section title="LeetCode" about="Connected through your LeetCode tab. Submit sends your code from there under your account, and Sync on the Tries screen brings back what you did on the site.">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={check} disabled={checking}>
            {checking ? "Checking" : "Check who's signed in"}
          </Button>
          <p role="status" className={answer.bad ? "text-bad" : "text-ok"}>{answer.text}</p>
        </div>
      </Section>
    );
  }
  if (status?.leetcode === "closed") {
    return (
      <Section title="LeetCode" about="The extension is on, but no LeetCode tab is open. Open one, sign in, and leave it open while you practise.">
        <OpenLeetCode />
      </Section>
    );
  }
  return (
    <Section title="LeetCode" about="Not connected. You can still solve JavaScript problems here and send those tries later. To connect, add the app's extension to Chrome, Edge or Brave once:">
      <ol className="max-w-[70ch] list-decimal space-y-1.5 pl-5">
        <li>Open <Code>chrome://extensions</Code> and turn on Developer mode.</li>
        <li>
          Press Load unpacked and choose this folder:
          <Code block>{status?.extension || "extension/dist, inside the app's folder"}</Code>
        </li>
        <li>Open LeetCode in the same browser, sign in, and leave the tab open.</li>
      </ol>
      <div className="mt-3">
        <OpenLeetCode />
      </div>
      <p className="mt-3 max-w-[70ch] text-mute">Your sign-in stays in the browser: the extension never reads or passes on your password or session. LeetCode&apos;s terms don&apos;t allow automated access, so there is still some risk to your account. The app only contacts LeetCode when you press something.</p>
    </Section>
  );
}

const Code = ({ block, children }: { block?: boolean; children: ReactNode }) => (
  <code className={cx("rounded-[5px] bg-track px-1.5 py-0.5 font-mono text-small wrap-anywhere select-all", block && "mt-1.5 block w-fit rounded-control px-3 py-2")}>{children}</code>
);

const OpenLeetCode = () => (
  <a href="https://leetcode.com/problemset/" target="_blank" rel="noreferrer" className={buttonClass()}>
    Open LeetCode
  </a>
);

function ClaudeSection() {
  const { status } = useApp();
  if (status?.ai) return <Section title="Claude" about="Set up. When a submit fails, Claude looks for the line that caused it. Your code and the problem go to Anthropic only then, or when you ask for help." />;
  return (
    <Section title="Claude" about="Not set up. The hints written for 27 built-in problems still work. For help on your own code, put an API key from platform.claude.com in the file below, then restart the app.">
      <Code>{status?.env || ".env.local"}</Code>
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
