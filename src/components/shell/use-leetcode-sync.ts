"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { count } from "@/lib/format";
import { LeetCodeError } from "@/lib/leetcode/error";
import type { Practice, SyncProgress, SyncResult } from "@/lib/practice";

export interface SyncState {
  running: boolean;
  /** How far it is, how it ended, or what went wrong. */
  message: { text: string; bad: boolean };
  start: () => void;
}

const QUIET = { text: "", bad: false };

export function useLeetCodeSync(practice: Practice): SyncState {
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState(QUIET);
  const busy = useRef(false);

  const start = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setRunning(true);
    setMessage(QUIET);
    let last: SyncProgress | null = null;
    try {
      const result = await practice.sync((p) => {
        last = p;
        setMessage({ text: reading(p), bad: false });
      });
      setMessage({ text: describe(result), bad: false });
    } catch (error) {
      if (!(error instanceof LeetCodeError)) console.error(error);
      const reason = error instanceof LeetCodeError ? error.message : "Syncing failed. Try again.";
      setMessage({ text: last ? `${reason} Sync carries on from where it stopped.` : reason, bad: true });
    } finally {
      busy.current = false;
      setRunning(false);
    }
  }, [practice]);

  return useMemo(() => ({ running, message, start: () => void start() }), [running, message, start]);
}

const number = (n: number) => n.toLocaleString("en-GB");

/** The total is 0 when LeetCode didn't give one. */
const reading = ({ read, total }: SyncProgress) => {
  if (total && read >= total) return "Finishing up";
  return `Reading your LeetCode history, ${number(read)} ${total ? `of ${number(total)}` : "so far"}`;
};

function describe({ added, updated, waitingForDetails }: SyncResult): string {
  const news = added || updated ? [added && `${number(added)} new`, updated && `${number(updated)} updated`].filter(Boolean).join(", ") : "Up to date";
  return waitingForDetails ? `${news}. ${count(waitingForDetails, "problem")} still to load. Sync again to go on.` : news;
}
