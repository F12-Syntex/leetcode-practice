"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { PageTitle, Screen } from "@/components/shell/screen";
import { SETTINGS, store, useApp, useSetting } from "@/components/shell/app-state";
import { ArrowUpRightIcon, ColumnsIcon, FunctionIcon } from "@/components/ui/icons";
import { Marks } from "@/components/ui/marks";
import { Menu, MenuCheck, MenuChoices } from "@/components/ui/menu";
import { SearchField, isTyping } from "@/components/ui/search-field";
import { ago, minutes, redo } from "@/lib/format";
import type { Library, Row } from "@/lib/library";
import { ROADMAP } from "@/lib/roadmap";
import { AddRow } from "./add-row";
import { NoteCell } from "./note-cell";
import { Cell, FormulaBar, RowNumber, Sheet, SkeletonRows, type Column, type Sort } from "./sheet";

type Key = "number" | "title" | "topic" | "level" | "tries" | "took" | "last" | "redo" | "note";

const COLUMNS: Column<Key>[] = [
  { key: "number", label: "No.", right: true, className: "w-[64px]" },
  { key: "title", label: "Problem" },
  { key: "topic", label: "Topic" },
  { key: "level", label: "Level" },
  { key: "tries", label: "Tries" },
  { key: "took", label: "Took", right: true },
  { key: "last", label: "Last try" },
  { key: "redo", label: "Redo" },
  { key: "note", label: "Note", className: "w-[34%] min-w-[200px]" },
];
const FIXED: Key[] = ["number", "title"];
const LEVEL = { Easy: 0, Medium: 1, Hard: 2 };
const NONE: Key[] = [];

/** Late ones first, then lapsed ones in the order of the skill tree, then what comes later. */
function turn(r: Row): number | null {
  if (!r.lapsed) return r.dueIn;
  const place = ROADMAP.findIndex((p) => p.slug === r.slug);
  return ((place < 0 ? ROADMAP.length : place) + 1) / (ROADMAP.length + 2);
}

const VALUE: Record<Key, (r: Row) => number | string | null> = {
  number: (r) => Number(r.number) || null,
  title: (r) => r.title.toLowerCase(),
  topic: (r) => r.topic,
  level: (r) => LEVEL[r.difficulty],
  tries: (r) => r.attempts.length,
  took: (r) => r.took,
  last: (r) => r.attempts.at(-1)?.submittedAt ?? null,
  redo: turn,
  note: (r) => r.note.toLowerCase() || null,
};

const FORMULA: Record<Key, (r: Row, line: number) => string> = {
  number: (r) => r.number,
  title: (r) => `=LEETCODE(${r.number || r.slug})`,
  topic: (r) => r.topic,
  level: (r) => r.difficulty,
  tries: (_, n) => `=COUNT(tries of B${n})`,
  took: (_, n) => `=LAST(solve time of B${n})`,
  last: (_, n) => `=LAST(try of B${n})`,
  redo: (_, n) => `=REDO(B${n})`,
  note: (r) => r.note,
};

/** Blank values always go last, whichever way the sheet is sorted. */
function arrange(library: Library, search: string, topic: string, sort: Sort<Key>): Row[] {
  const q = search.trim().toLowerCase();
  const value = VALUE[sort.key];
  return library.rows
    .filter((r) => (!topic || r.topic === topic) && (!q || `${r.number} ${r.title} ${r.topic} ${r.note}`.toLowerCase().includes(q)))
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      if (x === null || y === null) return Number(x === null) - Number(y === null) || VALUE.title(a)!.toString().localeCompare(VALUE.title(b)!.toString());
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir || a.title.localeCompare(b.title);
    });
}

export function ProblemsScreen() {
  const { library, open } = useApp();
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("");
  const [sort, setSort] = useState<Sort<Key>>({ key: "redo", dir: 1 });
  const [at, setAt] = useState<[row: number, column: number]>([0, 1]);
  const [editing, setEditing] = useState<string | null>(null);
  const [hidden, setHidden] = useSetting<Key[]>(SETTINGS.hiddenColumns, NONE);
  const id = useId();

  const rows = useMemo(() => (library ? arrange(library, search, topic, sort) : []), [library, search, topic, sort]);
  const columns = useMemo(() => COLUMNS.filter((c) => !hidden?.includes(c.key)), [hidden]);
  const line = Math.min(at[0], Math.max(0, rows.length - 1));
  const col = Math.min(at[1], columns.length - 1);
  const row = rows[line] as Row | undefined;
  const key = columns[col].key;

  const edit = useCallback((r: Row) => (r.note.includes("\n") ? open(r.slug) : setEditing(r.slug)), [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const free = target === document.body || target.closest?.("[data-sheet]");
      if (!free || !row || isTyping(target) || document.querySelector("[role=dialog],[role=menu]") || e.ctrlKey || e.metaKey || e.altKey) return;
      const move = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] }[e.key];
      if (move) {
        const next: [number, number] = [Math.max(0, Math.min(rows.length - 1, line + move[0])), Math.max(0, Math.min(columns.length - 1, col + move[1]))];
        setAt(next);
        document.getElementById(`${id}-${next[0]}-${next[1]}`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
      } else if (e.key === "Enter" && target.tagName !== "A" && target.tagName !== "BUTTON") {
        if (key === "note") edit(row);
        else open(row.slug);
      } else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [rows, columns, line, col, row, key, id, open, edit]);

  const topics = [
    { value: "", label: "Every topic", count: library?.rows.length ?? 0 },
    ...(library?.topics ?? []).map((t) => ({ value: t.name, label: t.name, count: t.problems })),
  ];
  const clear = () => {
    setSearch("");
    setTopic("");
  };

  return (
    <Screen
      bar={
        <>
          <PageTitle>Problems</PageTitle>
          <FormulaBar cell={`${String.fromCharCode(65 + col)}${line + 2}`} icon={<FunctionIcon size={16} />} text={row ? FORMULA[key](row, line + 2) : ""} />
          <SearchField value={search} onChange={setSearch} label="Search" className="w-[200px] max-md:h-[38px] max-md:w-auto max-md:flex-1" />
          <Menu label={<span className="max-md:max-w-[84px] max-md:truncate">{topic || "Every topic"}</span>} name={`Topic: ${topic || "every topic"}`} on={!!topic}>
            <MenuChoices value={topic} onChange={setTopic} choices={topics} />
          </Menu>
          <div className="contents max-md:hidden">
            <Menu label="Columns" icon={<ColumnsIcon size={16} />}>
              <p className="px-[9px] pt-1.5 pb-[5px] text-small text-mute">Show columns</p>
              {COLUMNS.filter((c) => !FIXED.includes(c.key)).map((c) => (
                <MenuCheck
                  key={c.key}
                  checked={!hidden?.includes(c.key)}
                  onChange={(on) => setHidden(on ? (hidden ?? []).filter((k) => k !== c.key) : [...(hidden ?? []), c.key])}
                >
                  {c.label}
                </MenuCheck>
              ))}
            </Menu>
          </div>
        </>
      }
    >
      <div data-sheet className="absolute inset-0">
        <Sheet
          label="Your problems"
          columns={columns}
          sort={sort}
          onSort={(k) => setSort((s) => ({ key: k, dir: s.key === k ? (-s.dir as 1 | -1) : 1 }))}
          column={row ? col : undefined}
          used={library ? Math.max(1, rows.length) + 1 : 12}
        >
          {!library && <SkeletonRows rows={12} columns={columns.length} />}
          {library && !rows.length && (
            <tr>
              <RowNumber n={2} />
              <Cell colSpan={columns.length} className="text-mute">
                {library.rows.length ? (
                  <>
                    No problems match.{" "}
                    <button type="button" className="font-medium text-accent hover:underline" onClick={clear}>
                      Clear search and topic
                    </button>
                  </>
                ) : (
                  <>
                    Nothing here yet. Start with{" "}
                    <button type="button" className="font-medium text-accent hover:underline" onClick={() => open(library.next!.slug)}>
                      {library.next!.title}
                    </button>
                    , the first problem in the skill tree.
                  </>
                )}
              </Cell>
            </tr>
          )}
          {rows.map((r, i) => (
            <tr key={r.slug} className="group/row">
              <RowNumber n={i + 2} on={i === line} />
              {columns.map((c, j) => (
                <Cell
                  key={c.key}
                  id={`${id}-${i}-${j}`}
                  right={c.right}
                  selected={i === line && j === col}
                  onClick={() => {
                    setAt([i, j]);
                    if (c.key === "note" && editing !== r.slug) edit(r);
                  }}
                  onDoubleClick={() => c.key !== "note" && open(r.slug)}
                  className={c.key === "note" ? "max-w-0" : undefined}
                >
                  <Content column={c.key} row={r} now={library!.now} editing={editing === r.slug} onDone={() => setEditing(null)} />
                </Cell>
              ))}
            </tr>
          ))}
          {library && <AddRow n={Math.max(1, rows.length) + 2} span={columns.length} library={library} />}
        </Sheet>
      </div>
    </Screen>
  );
}

function Content({ column, row, now, editing, onDone }: { column: Key; row: Row; now: number; editing: boolean; onDone: () => void }) {
  switch (column) {
    case "number":
      return <span className="text-mute">{row.number}</span>;
    case "title":
      return (
        <Link href={`/problems/${row.slug}`} prefetch={false} className="group/name flex items-center gap-[5px] font-medium hover:text-accent">
          <span className="max-md:max-w-[52vw] max-md:truncate">{row.title}</span>
          <ArrowUpRightIcon size={16} className="text-accent opacity-0 transition-opacity group-hover/row:opacity-100 group-focus-visible/name:opacity-100 max-md:hidden" />
        </Link>
      );
    case "topic":
      return <span className="text-soft">{row.topic}</span>;
    case "level":
      return <span className="text-soft">{row.difficulty}</span>;
    case "tries":
      return <Marks attempts={row.attempts} />;
    case "took":
      return <span className="text-soft">{minutes(row.took)}</span>;
    case "last":
      return <span className="text-soft">{row.attempts.length ? ago(row.attempts.at(-1)!.submittedAt, now) : ""}</span>;
    case "redo":
      return <Redo row={row} />;
    case "note":
      return <NoteCell key={String(editing)} row={row} editing={editing} onDone={onDone} onSave={(body) => void store.saveNote(row.slug, body, Date.now())} />;
  }
}

/** Gets redder as the day comes closer. */
function Redo({ row: { dueIn, lapsed } }: { row: Row }) {
  // "1417 days late" helps nobody. The Last try column says how long it's been.
  if (lapsed) return <span className="text-soft">Due</span>;
  if (dueIn === null || dueIn >= 7) return redo(dueIn);
  const now = dueIn <= 0;
  const depth = now ? 14 : Math.round(12 - dueIn * 1.5);
  return (
    <span className={`-ml-2 inline-flex h-[22px] items-center rounded-full px-2 ${now ? "font-medium text-bad" : ""}`} style={{ background: `color-mix(in srgb, var(--app-bad) ${depth}%, transparent)` }}>
      {redo(dueIn)}
    </span>
  );
}
