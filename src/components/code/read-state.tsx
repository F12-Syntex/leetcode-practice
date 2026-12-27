"use client";

import { useEffect, useState } from "react";
import { cx } from "@/components/ui/cx";
import { EyeIcon, EyeSlashIcon } from "@/components/ui/icons";
import { runsOf } from "@/lib/teach/follow";
import type { ReadingState } from "./use-reading";

interface Props {
  reading: ReadingState;
  /** It follows your code by itself. */
  following: boolean;
  /** The line that has to be finished before it reads on, or 0. */
  unfinished: number;
  /** When this same code was reviewed, or null. */
  reviewedAt: number | null;
  /** The review is being written. */
  reviewing: boolean;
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

/** Always says whether the AI knows your code as it is now. */
export function ReadState({ reading, following, unfinished, reviewedAt, reviewing, blank, lines, walking, onRead }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const { read, busy, error, need } = reading;
  const all = lines === 1 ? "your one line" : `all ${lines} lines`;
  const one = need.length === 1 ? "that line" : "those lines";
  const [text, action]: [string, string] = walking
    ? [`Checks your code ${walking}`, ""]
    : reviewing
      ? ["Reading your code", ""]
      : busy
        ? [read ? "Reading your change" : "Reading your code", ""]
        : blank
          ? ["No code to read yet", ""]
          : error && need.length
            ? [error, "Try again"]
            : reviewedAt !== null && need.length
              ? [`Reviewed ${all} ${ago(reviewedAt, Math.max(now, reviewedAt))}`, "Show steps"]
              : !need.length
                ? [`Up to date with ${all}`, ""]
                : following
                  ? [unfinished ? `Reads on when line ${unfinished} is finished` : "Catches up when you pause", ""]
                  : [read ? `Hasn't read line${need.length === 1 ? "" : "s"} ${runsOf(need)}` : "Hasn't read your code", read ? `Read ${one}` : "Read it"];

  const unread = action !== "" && action !== "Show steps";

  return (
    <div role="status" className="flex min-w-0 items-center gap-2 text-mute">
      {unread ? <EyeSlashIcon size={16} className="shrink-0" /> : <EyeIcon size={16} className={cx("shrink-0 text-mark-strong", (busy || reviewing) && "animate-pulse")} />}
      <span className={cx("truncate", unread && "@max-md:sr-only")} title={text}>{text}</span>
      {action && (
        <button type="button" onClick={onRead} className={cx("h-6 shrink-0 rounded-full bg-control px-2.5 font-medium text-fg shadow-control hover:bg-hover", !unread && "@max-md:hidden")}>
          {action}
        </button>
      )}
    </div>
  );
}
