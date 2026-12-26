"use client";

import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import { ArrowDownIcon, ArrowsDownUpIcon, ArrowUpIcon } from "@/components/ui/icons";

/** Row height, as in --spacing-row. */
const ROW = 34;
/** The letters and the column names. */
const HEAD = 22 + ROW;
/** Empty rows that keep the last real one clear of the dock. */
const SPARE = 3;

export interface Column<K extends string> {
  key: K;
  label: string;
  className?: string;
  right?: boolean;
}

export interface Sort<K extends string> {
  key: K;
  dir: 1 | -1;
}

interface SheetProps<K extends string> {
  label: string;
  columns: Column<K>[];
  sort?: Sort<K>;
  onSort?: (key: K) => void;
  /** The column of the selected cell. */
  column?: number;
  /** Rows in `children`, so the rest of the window can be filled with empty ones. */
  used: number;
  children: ReactNode;
}

const TH = "h-row border-r border-b px-[11px] text-left font-medium whitespace-nowrap";
const NUMBER = "sticky left-0 z-10 w-11 min-w-10 border-r border-b border-grid border-r-line bg-head px-0 text-center text-xs font-normal text-mute";

/** A spreadsheet: letters across the top, numbers down the side, lines all the way to the bottom of the window. */
export function Sheet<K extends string>({ label, columns, sort, onSort, column, used, children }: SheetProps<K>) {
  const box = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(900);

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const left = height - HEAD - used * ROW;
  const empty = Math.max(SPARE, Math.ceil(left / ROW));
  // The last row takes what is left over, so a short sheet ends exactly at the window's edge.
  const last = left > SPARE * ROW ? left - (empty - 1) * ROW : ROW;

  return (
    <motion.div ref={box} layoutScroll className="absolute inset-0 overflow-auto overscroll-contain">
      <table className="w-max min-w-full border-separate border-spacing-0 tabular-nums" aria-label={label}>
        <thead>
          <tr aria-hidden className="text-tiny text-mute">
            <td className={cx(NUMBER, "top-0 z-30 h-[22px]")} />
            {columns.map((c, i) => (
              <td key={c.key} className={cx("sticky top-0 z-20 h-[22px] border-r border-b border-grid text-center", i === column ? "bg-tint font-semibold text-accent" : "bg-head")}>
                {String.fromCharCode(65 + i)}
              </td>
            ))}
          </tr>
          <tr>
            <td className={cx(NUMBER, "top-[22px] z-30 h-row border-b-line")}>1</td>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                aria-sort={sort?.key === c.key ? (sort.dir > 0 ? "ascending" : "descending") : undefined}
                className={cx(TH, "sticky top-[22px] z-20 border-r-grid border-b-line bg-bg text-mute", c.className, c.right && "text-right")}
              >
                {onSort ? <SortButton on={sort?.key === c.key} dir={sort?.dir ?? 1} right={c.right} label={c.label} onClick={() => onSort(c.key)} /> : c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {children}
          {Array.from({ length: empty }, (_, i) => (
            <tr key={`empty-${i}`} aria-hidden style={{ height: i === empty - 1 ? last : ROW }}>
              <td className={NUMBER}>{used + i + 2}</td>
              {columns.map((c) => (
                <td key={c.key} className="border-r border-b border-grid" />
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </motion.div>
  );
}

function SortButton({ on, dir, right, label, onClick }: { on: boolean; dir: 1 | -1; right?: boolean; label: string; onClick: () => void }) {
  const Icon = !on ? ArrowsDownUpIcon : dir > 0 ? ArrowUpIcon : ArrowDownIcon;
  return (
    <button type="button" onClick={onClick} className={cx("group/sort flex h-full w-full items-center gap-[5px] hover:text-fg", right && "flex-row-reverse", on && "text-fg")}>
      {label}
      <Icon size={14} className={on ? "text-accent" : "opacity-0 transition-opacity group-hover/sort:opacity-70 group-focus-visible/sort:opacity-70"} />
    </button>
  );
}

export const RowNumber = ({ n, on }: { n: number; on?: boolean }) => (
  <td aria-hidden className={cx(NUMBER, on && "bg-tint! font-semibold text-accent")}>{n}</td>
);

interface CellProps {
  id?: string;
  selected?: boolean;
  right?: boolean;
  className?: string;
  colSpan?: number;
  onClick?: () => void;
  onDoubleClick?: () => void;
  children?: ReactNode;
}

/** One cell. The green outline glides from the last selected cell to this one. */
export function Cell({ id, selected, right, className, children, ...props }: CellProps) {
  return (
    <td id={id} className={cx("relative h-row border-r border-b border-grid px-[11px] whitespace-nowrap group-hover/row:bg-hover", right && "text-right", className)} {...props}>
      {children}
      {selected && (
        <motion.span
          layoutId="selected-cell"
          transition={{ duration: 0.14, ease: "easeOut" }}
          className="pointer-events-none absolute -top-px -left-px right-0 bottom-0 z-1 shadow-[inset_0_0_0_2px_var(--app-accent)]"
          style={{ borderRadius: 5 }}
        />
      )}
    </td>
  );
}

export const SkeletonRows = ({ rows, columns }: { rows: number; columns: number }) =>
  Array.from({ length: rows }, (_, i) => (
    <tr key={i}>
      <RowNumber n={i + 2} />
      {Array.from({ length: columns }, (_, c) => (
        <Cell key={c}>
          <span className="block h-2.5 animate-pulse rounded-full bg-track" style={{ width: 40 + ((i * 37 + c * 53) % 60) }} />
        </Cell>
      ))}
    </tr>
  ));

/** The bar above the sheet that says what the selected cell holds. */
export function FormulaBar({ cell, icon, text }: { cell: string; icon: ReactNode; text: string }) {
  return (
    <div className="flex h-control min-w-0 flex-1 items-center rounded-control bg-control pr-3 pl-1 shadow-control max-md:hidden">
      <b className="grid h-[26px] min-w-[38px] place-items-center rounded-md bg-track px-[9px] text-[13px] font-medium">{cell}</b>
      <span className="mr-[9px] ml-[11px] text-mute">{icon}</span>
      <span className="truncate" aria-live="off">
        {text.startsWith("=") ? <Formula text={text} /> : text}
      </span>
    </div>
  );
}

const Formula = ({ text }: { text: string }) =>
  text.split(/([A-Z]{2,}(?=\()|\b[A-Z]\d+\b)/).map((part, i) =>
    i % 2 ? (
      <span key={i} className={cx("font-medium", part.length > 2 && !/\d/.test(part) ? "text-accent" : "text-[var(--app-fn)]")}>
        {part}
      </span>
    ) : (
      part
    ),
  );
