"use client";

import { useState } from "react";
import { useApp } from "@/components/shell/app-state";
import { Button, buttonClass } from "@/components/ui/button";
import { LeetCodeError } from "@/lib/leetcode/error";
import { remote } from "@/lib/leetcode/remote";
import { Code, Section } from "./section";

export function LeetCodeSection() {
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
    <Section title="LeetCode" about="Not connected. You can still solve JavaScript problems here and send those tries later. To connect, add the app's extension to Chrome, Edge or Brave once.">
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

const OpenLeetCode = () => (
  <a href="https://leetcode.com/problemset/" target="_blank" rel="noreferrer" className={buttonClass()}>
    Open LeetCode
  </a>
);
