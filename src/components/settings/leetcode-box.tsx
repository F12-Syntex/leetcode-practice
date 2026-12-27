"use client";

import { useState, type ReactNode } from "react";
import { useApp } from "@/components/shell/app-state";
import { Button, buttonClass } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { PlugsIcon } from "@/components/ui/icons";
import { Popover } from "@/components/ui/popover";
import { LeetCodeError } from "@/lib/leetcode/error";
import { remote } from "@/lib/leetcode/remote";
import { Box, type BoxProps } from "./map";

export function LeetCodeBox(props: BoxProps) {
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

  const state = status?.leetcode;
  return (
    <Box {...props} title="LeetCode" icon={<PlugsIcon size={18} />} ready={state === "ready"} state={!status ? "" : state === "ready" ? "Connected" : state === "closed" ? "No tab open" : "Not connected"}>
      {state === "ready" && (
        <>
          <p className="text-mute">Through your open LeetCode tab. Submit sends your code under your account, and Sync on the Tries page brings back what you did on the site.</p>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={check} disabled={checking}>
              {checking ? "Checking" : "Check who's signed in"}
            </Button>
            <p role="status" className={answer.bad ? "text-bad" : "text-ok"}>{answer.text}</p>
          </div>
        </>
      )}
      {state === "closed" && (
        <>
          <p className="text-mute">The extension is on, but no LeetCode tab is open. Open one, sign in, and leave it open while you practise.</p>
          <div>
            <OpenLeetCode />
          </div>
        </>
      )}
      {status && state !== "ready" && state !== "closed" && (
        <>
          <p className="text-mute">You can still solve JavaScript problems here and send those tries later.</p>
          <div>
            <Popover label="Connect" primary>
              <Steps folder={status.extension} />
            </Popover>
          </div>
        </>
      )}
    </Box>
  );
}

function Steps({ folder }: { folder: string }) {
  return (
    <>
      <h3 className="font-semibold">Connect LeetCode once</h3>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5">
        <li>In Chrome, Edge or Brave, open <Code>chrome://extensions</Code> and turn on Developer mode.</li>
        <li>
          Press Load unpacked and choose this folder:
          <Code block>{folder || "extension/dist, inside the app's folder"}</Code>
        </li>
        <li>Open LeetCode in the same browser, sign in, and leave the tab open.</li>
      </ol>
      <div className="mt-3">
        <OpenLeetCode />
      </div>
      <p className="mt-3 text-mute">Your sign-in stays in the browser: the extension never reads or passes on your password or session. LeetCode&apos;s terms don&apos;t allow automated access, so there is still some risk to your account. The app only contacts LeetCode when you press something.</p>
    </>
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
