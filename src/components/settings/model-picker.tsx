"use client";

import { Combobox } from "@base-ui/react/combobox";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { SETTINGS, useSetting } from "@/components/shell/app-state";
import { Button, buttonClass } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { CaretUpDownIcon, CheckIcon, MagnifyingGlassIcon } from "@/components/ui/icons";
import { POPUP } from "@/components/ui/menu";
import { AUTO, priceOf, type Model } from "@/lib/ai/models";

const AUTOMATIC: Model = { id: AUTO, name: "Automatic", price: null };

/** Every word has to be somewhere in the name, so "claude haiku" and "free llama" both work. */
const matches = (m: Model, typed: string) => {
  const text = `${m.name} ${m.id} ${priceOf(m)}`.toLowerCase();
  return typed.toLowerCase().split(/\s+/).every((word) => text.includes(word));
};

/** `children` sit beside the button. */
export function ModelPicker({ children }: { children?: ReactNode }) {
  const [id, setId] = useSetting<string>(SETTINGS.model, AUTO);
  const [list, setList] = useState<Model[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const reply = await fetch("/api/ai/models", { method: "POST" }).catch(() => null);
    const body = await reply?.json().catch(() => null);
    if (reply?.ok) setList(body);
    setError(reply?.ok ? "" : (body?.error ?? "Couldn't reach the app's own server. Is it still running?"));
  }, []);
  useEffect(() => {
    // Setting state after the answer arrives, not during the effect.
    void Promise.resolve().then(load);
  }, [load]);

  const items = useMemo(() => [AUTOMATIC, ...(list ?? [])], [list]);
  const picked = items.find((m) => m.id === id) ?? (id ? { id, name: id, price: null } : null);
  const gone = list && id && !items.some((m) => m.id === id);

  return (
    <div>
      <Combobox.Root items={items} value={picked} onValueChange={(m) => m && setId(m.id)} isItemEqualToValue={(a, b) => a.id === b.id} itemToStringLabel={(m: Model) => m.name} filter={matches} autoHighlight>
        <Combobox.Label className="sr-only">Model</Combobox.Label>
        <div className="flex flex-wrap gap-2">
          <Combobox.Trigger className={buttonClass("plain", "md", "min-w-[200px] max-w-full shrink!")}>
            <span className="mr-auto truncate">{picked?.name}</span>
            <CaretUpDownIcon size={14} className="shrink-0 text-mute" />
          </Combobox.Trigger>
          {children}
        </div>
        <Combobox.Portal>
          <Combobox.Positioner sideOffset={6} align="start" collisionPadding={12} className="z-40">
            <Combobox.Popup aria-label="Pick a model" className={cx(POPUP, "flex h-[min(420px,var(--available-height))] w-[min(560px,calc(100vw-24px))] origin-(--transform-origin) flex-col p-0!")}>
              <label className="flex h-11 shrink-0 items-center gap-2.5 border-b border-line px-3.5 text-mute">
                <MagnifyingGlassIcon size={16} className="shrink-0" />
                <Combobox.Input placeholder="Find a model" aria-label="Find a model" className="h-full min-w-0 flex-1 bg-transparent text-fg outline-none" />
              </label>
              <Combobox.Empty className="px-3.5 py-3 text-mute empty:hidden">No model matches that.</Combobox.Empty>
              <Combobox.List className="min-h-0 flex-1 scroll-py-1.5 overflow-auto p-1.5 empty:hidden">
                {(m: Model) => (
                  <Combobox.Item key={m.id} value={m} className="flex h-9 items-center gap-2 rounded-[7px] px-2.5 outline-none data-highlighted:bg-active">
                    <span className="w-4 shrink-0 text-accent">
                      <Combobox.ItemIndicator render={<CheckIcon size={14} weight="bold" />} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{m.name}</span>
                    <span className="shrink-0 text-small text-mute tabular-nums">{priceOf(m)}</span>
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      <p className="mt-2 text-mute">
        {id === AUTO ? "OpenRouter picks a model for each question, so the price varies." : picked?.price && priceOf(picked) !== "Free" ? `${priceOf(picked)}, for a million tokens. That's about 750,000 words.` : ""}
      </p>
      {gone && <p role="alert" className="mt-2 text-bad">OpenRouter doesn&apos;t list this model any more. Pick another one.</p>}
      {error && (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-bad">
          {error}
          <Button size="sm" onClick={() => void load()}>Try again</Button>
        </div>
      )}
    </div>
  );
}
