"use client";

import { useState } from "react";
import { SETTINGS, useApp, useSetting } from "@/components/shell/app-state";
import { Button } from "@/components/ui/button";
import { LightbulbIcon } from "@/components/ui/icons";
import { Popover } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { costText, thisMonth, type MonthUse } from "@/lib/ai/use";
import { Box, type BoxProps } from "./map";
import { ModelPicker } from "./model-picker";

const KEYS = "https://openrouter.ai/keys";

export function AiBox(props: BoxProps) {
  const { status } = useApp();
  const [replacing, setReplacing] = useState(false);
  const ready = status?.ai;

  return (
    <Box {...props} title="AI help" icon={<LightbulbIcon size={18} />} ready={Boolean(ready)} state={!status ? "" : ready ? "Key saved" : "Needs a key"}>
      <p className="text-mute">
        Hints, explanations and reviews from the model you pick. A failed submission is looked at too. The problem and your code go to OpenRouter and the company behind the model, and OpenRouter charges your account.
      </p>
      {ready && (
        <>
          <ModelPicker>
            <Popover label="Replace key" quiet open={replacing} onOpenChange={setReplacing}>
              <KeyForm saved onDone={() => setReplacing(false)} />
            </Popover>
          </ModelPicker>
          <AutoNotes />
          <Used />
        </>
      )}
      {status && !ready && (
        <>
          <KeyForm />
          <p className="text-mute">Without a key you still get the hints written for the 27 built-in problems.</p>
        </>
      )}
    </Box>
  );
}

function KeyForm({ saved, onDone }: { saved?: boolean; onDone?: () => void }) {
  const { refresh } = useApp();
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (value: string) => {
    setBusy(true);
    setError("");
    const reply = await fetch("/api/ai/key", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: value }) }).catch(() => null);
    const problem = reply?.ok ? "" : ((await reply?.json().catch(() => null))?.error ?? "Couldn't reach the app's own server. Is it still running?");
    if (!problem) {
      setKey("");
      await refresh();
    }
    setError(problem);
    setBusy(false);
    if (!problem) onDone?.();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(key.trim());
      }}
    >
      <label htmlFor="ai-key" className="font-medium">
        {saved ? "New OpenRouter key" : "OpenRouter key"}
      </label>
      <div className="mt-1.5 flex flex-wrap gap-2">
        <TextField
          id="ai-key"
          type="password"
          autoComplete="off"
          spellCheck={false}
          placeholder="sk-or-…"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby="ai-key-about"
          className="w-[240px] min-w-0 flex-auto font-mono"
        />
        <Button type="submit" look="primary" disabled={busy || !key.trim()}>
          {busy ? "Checking" : "Save"}
        </Button>
        {saved && (
          <Button look="quiet" onClick={() => void save("")} disabled={busy}>
            Remove key
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-bad">
          {error}
        </p>
      )}
      <p id="ai-key-about" className="mt-2 text-mute">
        Get one from{" "}
        <a href={KEYS} target="_blank" rel="noreferrer" className="font-medium text-accent underline underline-offset-2">
          openrouter.ai/keys
        </a>
        . It&apos;s saved in a file on this computer and isn&apos;t part of your backups.
      </p>
    </form>
  );
}

/** So there are no surprises on the bill. */
function Used() {
  const [kept] = useSetting<MonthUse | null>(SETTINGS.aiUse, null);
  const [now] = useState(() => Date.now());
  const { answers, tokens, cost } = thisMonth(kept, now);
  return (
    <p className="border-t border-line pt-3 text-mute">
      {answers ? (
        <>
          This month: <span className="font-medium text-fg tabular-nums">{costText(cost)}</span> for {answers} {answers === 1 ? "answer" : "answers"} ({tokens.toLocaleString("en-GB")} tokens).
        </>
      ) : (
        "Nothing used this month."
      )}
    </p>
  );
}

function AutoNotes() {
  const [on, setOn] = useSetting(SETTINGS.autoNotes, true);
  return (
    <label className="flex cursor-pointer items-center gap-5 border-t border-line pt-3">
      <span className="flex-1">
        <span className="font-medium">Write my notes</span>
        <span className="mt-0.5 block text-mute">Each time you solve a problem, its note gets the idea, the steps and what to watch out for. What you wrote yourself stays.</span>
      </span>
      <Switch checked={on ?? true} disabled={on === undefined} onCheckedChange={setOn} />
    </label>
  );
}
