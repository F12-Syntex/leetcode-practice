"use client";

import { useEffect, useState } from "react";
import { cx } from "@/components/ui/cx";
import { EyeIcon, EyeSlashIcon } from "@/components/ui/icons";
import type { ReadingState } from "./use-reading";

interface Props {
  reading: ReadingState;
  blank: boolean;
  lines: number;
  /** What the walkthrough does with the code, while it is open. */
  walking: "as you type" | "when you ask" | null;
  onRead: () => void;
}

function ago(at: number, now: number): string {
  const min = Math.floor((now - at) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  return `on ${new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

function linesOf(changed: number[]): string {
  if (!changed.length) return "your last change";
  if (changed.length === 1) return `line ${changed[0]}`;
  const together = changed.at(-1)! - changed[0] === changed.length - 1;
  return together ? `lines ${changed[0]} to ${changed.at(-1)}` : `${changed.length} changed lines`;
}

/** Always says what the AI has read of your code, and when. */
export function ReadState({ reading, blank, lines, walking, onRead }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const { read, busy, error, stale, changed } = reading;
  const [text, unread]: [string, string] = walking
    ? [`Checks your code ${walking}`, ""]
    : busy
      ? ["Reading your code", ""]
      : blank
        ? ["No code to read yet", ""]
        : error
          ? [error, "Try again"]
          : !read
            ? ["Hasn't read your code", "Read it"]
            : stale
              ? [`Hasn't read ${linesOf(changed)} yet`, "Read it"]
              : [`Read ${lines === 1 ? "your one line" : `all ${lines} lines`} ${ago(read.at, Math.max(now, read.at))}`, ""];

  return (
    <div role="status" className="flex min-w-0 items-center gap-2 text-mute">
      {unread ? <EyeSlashIcon size={16} className="shrink-0" /> : <EyeIcon size={16} className={cx("shrink-0 text-mark-strong", busy && "animate-pulse")} />}
      <span className={cx("truncate", unread && "@max-md:sr-only")} title={text}>{text}</span>
      {unread && (
        <button type="button" onClick={onRead} className="h-6 shrink-0 rounded-full bg-control px-2.5 font-medium text-fg shadow-control hover:bg-hover">
          {unread}
        </button>
      )}
    </div>
  );
}
