"use client";

import { closeSearchPanel, findNext, findPrevious, getSearchQuery, replaceAll, replaceNext, SearchQuery, setSearchQuery } from "@codemirror/search";
import type { EditorState } from "@codemirror/state";
import { runScopeHandlers, type EditorView } from "@codemirror/view";
import { useEffect, useRef, useState } from "react";
import { IconButton } from "@/components/ui/button";
import { cx } from "@/components/ui/cx";
import { ArrowDownIcon, ArrowUpIcon, CaretRightIcon, XIcon } from "@/components/ui/icons";

export interface Found {
  /** Which match is selected, from 1. Zero when none is. */
  at: number;
  total: number;
}

const MOST = 999;

export function countFound(state: EditorState): Found {
  const query = getSearchQuery(state);
  if (!query.valid) return { at: 0, total: 0 };
  const { from, to } = state.selection.main;
  const found = { at: 0, total: 0 };
  const cursor = query.getCursor(state);
  for (let m = cursor.next(); !m.done && found.total < MOST; m = cursor.next()) {
    found.total++;
    if (m.value.from === from && m.value.to === to) found.at = found.total;
  }
  return found;
}

const FIELD = "h-7 w-full min-w-0 flex-1 rounded-[7px] bg-track px-2.5 font-mono text-small text-fg shadow-[inset_0_0_0_1px_var(--app-line)] outline-none focus:shadow-focus";
const ACTION = "h-7 shrink-0 rounded-full px-2.5 text-small font-medium text-soft transition-colors hover:bg-active hover:text-fg disabled:pointer-events-none disabled:opacity-45";

/** Find and replace, in the corner above the code. The code moves down for it, so nothing is covered. */
export function FindBar({ view, found }: { view: EditorView; found: Found }) {
  const input = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState(false);
  const [query, setQuery] = useState(() => {
    const { search, replace, caseSensitive } = getSearchQuery(view.state);
    return { search, replace, caseSensitive };
  });

  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);

  const change = (part: Partial<typeof query>) => {
    const next = { ...query, ...part };
    setQuery(next);
    view.dispatch({ effects: setSearchQuery.of(new SearchQuery({ ...next, literal: true })) });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (runScopeHandlers(view, e.nativeEvent, "search-panel")) {
      e.preventDefault();
    } else if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
      e.preventDefault();
      if (e.target !== input.current) replaceNext(view);
      else if (e.shiftKey) findPrevious(view);
      else findNext(view);
    }
  };

  const none = found.total === 0;
  const count = !query.search ? "" : none ? "None" : `${found.at ? `${found.at} of ` : ""}${found.total === MOST ? `${MOST}+` : found.total}`;
  return (
    <div role="search" aria-label="Find in your code" onKeyDown={onKeyDown} className="grid w-[min(380px,calc(100vw-32px))] grid-cols-[minmax(0,1fr)] gap-1.5 rounded-pop bg-pop p-1.5 font-sans text-body shadow-float">
      <div className="flex items-center gap-0.5">
        <IconButton label="Replace" aria-expanded={replacing} onClick={() => setReplacing(!replacing)} className="size-7">
          <CaretRightIcon size={13} className={cx("transition-transform", replacing && "rotate-90")} />
        </IconButton>
        <div className="relative flex min-w-0 flex-1">
          <input
            ref={input}
            {...{ "main-field": "true" }}
            value={query.search}
            onChange={(e) => change({ search: e.target.value })}
            placeholder="Find"
            aria-label="Find"
            spellCheck={false}
            className={cx(FIELD, "pr-[74px]")}
          />
          <span role="status" className={cx("pointer-events-none absolute inset-y-0 right-2.5 text-tiny leading-7 tabular-nums", none && query.search ? "text-bad" : "text-mute")}>
            {count}
          </span>
        </div>
        <button
          type="button"
          aria-pressed={query.caseSensitive}
          aria-label="Match capital letters"
          title="Match capital letters"
          onClick={() => change({ caseSensitive: !query.caseSensitive })}
          className={cx("ml-1 size-7 shrink-0 rounded-[7px] text-small font-medium", query.caseSensitive ? "bg-active text-fg" : "text-mute hover:bg-active hover:text-fg")}
        >
          Aa
        </button>
        <IconButton label="Previous match" disabled={none} onClick={() => findPrevious(view)} className="size-7">
          <ArrowUpIcon size={15} />
        </IconButton>
        <IconButton label="Next match" disabled={none} onClick={() => findNext(view)} className="size-7">
          <ArrowDownIcon size={15} />
        </IconButton>
        <IconButton label="Close find" onClick={() => closeSearchPanel(view)} className="size-7">
          <XIcon size={14} />
        </IconButton>
      </div>
      {replacing && (
        <div className="flex items-center gap-0.5 pl-[30px]">
          <input value={query.replace} onChange={(e) => change({ replace: e.target.value })} placeholder="Replace with" aria-label="Replace with" spellCheck={false} className={FIELD} />
          <button type="button" disabled={none} onClick={() => replaceNext(view)} className={ACTION}>
            Replace
          </button>
          <button type="button" disabled={none} onClick={() => replaceAll(view)} className={ACTION}>
            All
          </button>
        </div>
      )}
    </div>
  );
}
