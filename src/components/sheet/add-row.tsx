"use client";

import { Autocomplete } from "@base-ui/react/autocomplete";
import { useMemo, useRef, useState } from "react";
import { Ask, Line } from "@/components/new/new-problem";
import { useSearch } from "@/components/new/use-search";
import { useApp } from "@/components/shell/app-state";
import { PlusIcon } from "@/components/ui/icons";
import { POPUP } from "@/components/ui/menu";
import { slugFromLink } from "@/lib/format";
import type { Library } from "@/lib/library";
import { ASK, fromSummary, suggest, type Pick } from "@/lib/pick";
import { RowNumber } from "./sheet";

const MOST = 7;

/** The row after the last one. Type in it to start a problem. */
export function AddRow({ n, span, library }: { n: number; span: number; library: Library }) {
  const { open } = useApp();
  const cell = useRef<HTMLTableCellElement>(null);
  const [typed, setTyped] = useState("");
  const { search, ask, clear } = useSearch();
  const query = typed.trim();

  const items = useMemo(() => {
    if (search?.found) return search.found.slice(0, MOST).map((p) => fromSummary(p, library));
    const list = suggest(library, typed).flatMap((g) => g.items).slice(0, MOST - 1);
    return query && !slugFromLink(query) ? [...list, ASK] : list;
  }, [library, typed, query, search]);

  return (
    <tr>
      <RowNumber n={n} />
      <td ref={cell} colSpan={span} className="h-row border-r border-b border-grid p-0 focus-within:shadow-[inset_0_0_0_2px_var(--app-accent)]">
        <Autocomplete.Root
          items={items}
          filter={null}
          autoHighlight
          openOnInputClick
          itemToStringValue={(p: Pick) => p.title}
          value={typed}
          onValueChange={(value, { reason }) => {
            if (reason === "item-press") return;
            setTyped(value);
            if (search) clear();
          }}
        >
          {/* The cell scrolls sideways with wide sheets, so the field sticks to the left edge. */}
          <label className="sticky left-11 flex w-[min(100%,calc(100vw-60px))] items-center gap-2 px-[11px] text-mute">
            <PlusIcon size={16} className="shrink-0" />
            <Autocomplete.Input
              placeholder="New problem: name, number or link"
              aria-label="Start a new problem"
              className="h-[calc(var(--spacing-row)-1px)] w-full bg-transparent text-fg outline-none"
            />
          </label>
          <Autocomplete.Portal>
            <Autocomplete.Positioner anchor={cell} align="start" sideOffset={6} collisionPadding={{ top: 8, bottom: 84, left: 8, right: 8 }} className="z-30">
              <Autocomplete.Popup className={`${POPUP} w-[min(460px,calc(100vw-16px))]`}>
                <Autocomplete.Empty>
                  <div className="px-[9px] py-2 text-mute empty:hidden">{search?.error || (query ? `LeetCode has nothing for “${query}”.` : "You've started every problem in the skill tree.")}</div>
                </Autocomplete.Empty>
                <Autocomplete.List>
                  {(p: Pick) => (
                    <Autocomplete.Item
                      key={p.slug}
                      value={p}
                      onClick={(e) => {
                        if (p !== ASK) return open(p.slug);
                        e.preventBaseUIHandler();
                        void ask(query);
                      }}
                      className="flex h-8 items-center gap-2.5 rounded-[7px] pr-2.5 pl-1 data-highlighted:bg-active"
                    >
                      {p === ASK ? <Ask query={query} search={search} /> : <Line pick={p} />}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      </td>
    </tr>
  );
}
