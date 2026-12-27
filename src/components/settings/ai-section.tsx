"use client";

import { useState } from "react";
import { SETTINGS, useApp, useSetting } from "@/components/shell/app-state";
import { Button } from "@/components/ui/button";
import { CheckIcon } from "@/components/ui/icons";
import { Switch } from "@/components/ui/switch";
import { TextField } from "@/components/ui/text-field";
import { ModelPicker } from "./model-picker";
import { Section } from "./section";

const KEYS = "https://openrouter.ai/keys";

export function AiSection() {
  const { status, refresh } = useApp();
  const [editing, setEditing] = useState(false);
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
      setEditing(false);
      await refresh();
    }
    setError(problem);
    setBusy(false);
  };

  const field = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(key.trim());
      }}
    >
      <label htmlFor="ai-key" className="font-medium">
        OpenRouter key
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
          className="w-[360px] max-w-full flex-auto font-mono sm:flex-none"
        />
        <Button type="submit" look="primary" disabled={busy || !key.trim()}>
          {busy ? "Checking" : "Save"}
        </Button>
        {editing && (
          <Button
            look="quiet"
            disabled={busy}
            onClick={() => {
              setEditing(false);
              setKey("");
              setError("");
            }}
          >
            Cancel
          </Button>
        )}
      </div>
      <p id="ai-key-about" className="mt-2 text-mute">
        Get one from{" "}
        <a href={KEYS} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
          openrouter.ai/keys
        </a>
        . It&apos;s saved in a file on this computer and isn&apos;t part of your backups.
      </p>
    </form>
  );

  return (
    <Section
      title="AI help"
      about="Hints, explanations and reviews from the model you pick. When you ask for help, submit something that fails, or get a note written, the problem and your code go to OpenRouter and the company behind that model. OpenRouter charges your account for it."
    >
      {status && (
        <>
          {status.ai && !editing ? (
            <div className="flex min-h-control flex-wrap items-center gap-2">
              <span className="mr-2 flex items-center gap-2 font-medium">
                <CheckIcon size={16} className="text-ok" />
                Your OpenRouter key is saved
              </span>
              <Button onClick={() => setEditing(true)} disabled={busy}>Replace</Button>
              <Button look="quiet" onClick={() => void save("")} disabled={busy}>
                Remove
              </Button>
            </div>
          ) : (
            field
          )}
          {error && (
            <p role="alert" className="mt-2 text-bad">
              {error}
            </p>
          )}
          {status.ai && <ModelPicker />}
          {status.ai && <AutoNotes />}
          {!status.ai && <p className="mt-4 max-w-[70ch] text-mute">Without a key you still get the hints written for the 27 built-in problems.</p>}
        </>
      )}
    </Section>
  );
}

function AutoNotes() {
  const [on, setOn] = useSetting(SETTINGS.autoNotes, true);
  return (
    <label className="mt-6 flex max-w-[70ch] cursor-pointer items-start gap-4">
      <span className="flex-1">
        <span className="font-medium">Write my notes</span>
        <span className="mt-1 block text-mute">Each time you solve a problem, its note gets the idea, the steps and what to watch out for. What you wrote yourself stays.</span>
      </span>
      <Switch checked={on ?? true} disabled={on === undefined} onCheckedChange={setOn} />
    </label>
  );
}
