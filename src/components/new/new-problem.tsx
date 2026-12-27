"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { useMemo, useRef, useState } from "react";
import { useApp } from "@/components/shell/app-state";
import { Button } from "@/components/ui/button";
import { ArrowDownIcon, ArrowElbowDownLeftIcon, ArrowUpIcon, MagnifyingGlassIcon } from "@/components/ui/icons";
import { Kbd } from "@/components/ui/kbd";
import { Window } from "@/components/ui/window";
import { builtIn } from "@/lib/builtin";
import { slugFromLink } from "@/lib/format";
import { htmlToText } from "@/lib/html";
import { ASK, fromSummary, suggest, type Pick, type PickGroup } from "@/lib/pick";
import { useSearch, type Search } from "./use-search";

/** Hovering shows the preview, which a finger can't do, so a tap shows it first. Enter has no clicks to count. */
const isTap = (clicks: number) => clicks > 0 && matchMedia("(pointer: coarse)").matches;

export function NewProblem({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { library, open: start } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState("");
  const [picked, setPicked] = useState<Pick | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  const { search, ask, clear } = useSearch();

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setTyped("");
      setPicked(null);
      clear();
    }
  }

  const query = typed.trim();
  const groups = useMemo(() => {
    if (!library) return [];
    const list = suggest(library, typed);
    if (!query || slugFromLink(query)) return list;
    const known = new Set(list.flatMap((g) => g.items.map((p) => p.slug)));
    if (!search?.found) return [...list, { label: "Not here?", items: [ASK] }];
    const more = search.found.filter((p) => !known.has(p.slug)).map((p) => fromSummary(p, library));
    return more.length ? [...list, { label: "From LeetCode", items: more }] : list;
  }, [library, typed, query, search]);

  const shown = picked ?? groups[0]?.items[0] ?? null;
  const act = (p: Pick) => (p === ASK ? void ask(query) : start(p.slug));

  return (
    <Autocomplete.Root
      inline
      open
      autoHighlight="always"
      keepHighlight
      filter={null}
      items={groups}
      itemToStringValue={(p: Pick) => p.title}
      value={typed}
      onValueChange={(value, { reason }) => {
        if (reason === "item-press") return;
        setTyped(value);
        setPicked(null);
        if (search) clear();
      }}
      onItemHighlighted={(p) => p && setPicked(p)}
    >
      <Window
        title="New problem"
        open={open}
        onOpenChange={onOpenChange}
        focus={input}
        bar={
          <label className="flex h-full min-w-0 flex-1 items-center gap-[11px] text-mute">
            <MagnifyingGlassIcon size={18} className="shrink-0" />
            <Autocomplete.Input
              ref={input}
              placeholder="Name, number or LeetCode link"
              aria-label="Find a new problem"
              className="h-full min-w-0 flex-1 bg-transparent text-title text-fg outline-none"
              onKeyDown={(e) => e.key === "Escape" && onOpenChange(false)}
            />
          </label>
        }
      >
        <div className="grid min-h-0 grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_42px] max-md:grid-cols-[minmax(0,1fr)] max-md:grid-rows-[minmax(0,1fr)_auto]">
          <div className="min-h-0 overflow-auto px-2 pt-1.5 pb-2.5">
            <Autocomplete.List aria-label="Problems">
              {(group: PickGroup) => (
                <Autocomplete.Group key={group.label} items={group.items}>
                  <Autocomplete.GroupLabel className="px-3 pt-[9px] pb-[5px] text-small font-medium text-mute">{group.label}</Autocomplete.GroupLabel>
                  <Autocomplete.Collection>
                    {(p: Pick) => (
                      <Autocomplete.Item
                        key={p.slug}
                        value={p}
                        onClick={(e) => (isTap(e.detail) && p !== ASK ? setPicked(p) : act(p))}
                        className="flex h-9 items-center gap-3 rounded-lg px-3 data-highlighted:bg-tint"
                      >
                        {p === ASK ? <Ask query={query} search={search} /> : <Line pick={p} />}
                      </Autocomplete.Item>
                    )}
                  </Autocomplete.Collection>
                </Autocomplete.Group>
              )}
            </Autocomplete.List>
            {search?.found && <Outcome search={search} empty={!groups.some((g) => g.label === "From LeetCode")} />}
          </div>
          <Preview pick={shown === ASK ? null : shown} onStart={act} />
          <footer className="col-span-full flex items-center gap-1.5 border-t border-line px-[18px] text-small text-mute max-md:hidden">
            <Kbd><ArrowUpIcon size={12} /></Kbd>
            <Kbd><ArrowDownIcon size={12} /></Kbd>
            <span className="mr-3">Move</span>
            <Kbd><ArrowElbowDownLeftIcon size={12} /></Kbd>
            <span>Start</span>
            <span className="ml-auto" />
            <Kbd>Esc</Kbd>
            <span>Close</span>
          </footer>
        </div>
      </Window>
    </Autocomplete.Root>
  );
}

export const Line = ({ pick }: { pick: Pick }) => (
  <>
    <span className="w-[34px] shrink-0 text-right text-mute tabular-nums">{pick.number}</span>
    <span className="min-w-0 flex-1 truncate font-medium">{pick.title}</span>
    <span className="shrink-0 text-mute">{pick.difficulty}</span>
  </>
);

export const Ask = ({ query, search }: { query: string; search: Search | null }) => (
  <>
    <span className="grid w-[34px] shrink-0 justify-items-end text-mute">
      <MagnifyingGlassIcon size={16} />
    </span>
    <span className="min-w-0 flex-1 truncate font-medium">{search ? "Searching LeetCode…" : `Search LeetCode for “${query}”`}</span>
  </>
);

const Outcome = ({ search, empty }: { search: Search; empty: boolean }) =>
  search.error || empty ? (
    <p role="status" className="px-3 py-2.5 text-mute">
      {search.error || `LeetCode has nothing else for “${search.query}”.`}
    </p>
  ) : null;

function Preview({ pick, onStart }: { pick: Pick | null; onStart: (p: Pick) => void }) {
  const { library } = useApp();
  const text = useMemo(() => {
    const copy = pick && builtIn(pick.slug, 0);
    return copy ? htmlToText(copy.content) : "";
  }, [pick]);
  const stat = pick && library?.topics.find((t) => t.name === pick.topic);

  return (
    <aside className="flex min-h-0 flex-col gap-2.5 border-l border-line px-[22px] pt-5 pb-[18px] max-md:border-t max-md:border-l-0 max-md:px-[18px] max-md:pt-3.5 max-md:pb-4">
      {pick ? (
        <>
          <div>
            <h3 className="text-title font-semibold">{pick.title}</h3>
            {pick.difficulty && (
              <p className="text-mute">
                {pick.difficulty}, {pick.topic.toLowerCase()}
              </p>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-auto leading-[1.55] max-md:hidden">
            <p>{text || (pick.paid ? "This one needs LeetCode Premium." : "The full text comes from LeetCode when you start it.")}</p>
            {pick.why && <p className="mt-2.5">{pick.why}</p>}
            {stat && stat.tries > 0 && (
              <p className="mt-2.5 text-mute">
                You pass {stat.rate}% of your tries in this topic
                {stat.averageMinutes === null ? "." : ` and take about ${stat.averageMinutes} minutes.`}
              </p>
            )}
          </div>
          <Button look="primary" size="lg" onClick={() => onStart(pick)}>
            {pick.started ? "Open this problem" : "Start this problem"}
          </Button>
        </>
      ) : (
        <p className="m-auto max-w-[28ch] text-center text-mute">Pick a problem to see what it asks.</p>
      )}
    </aside>
  );
}
