"use client";

import Dexie from "dexie";
import { useEffect, useState } from "react";
import { EVERY_MS, type Backups } from "@/lib/backup";

const CHECK_MS = 60_000;

/** Backs up at most every 30 minutes, and only after something changed. Returns what went wrong last, if anything. */
export function useAutoBackup(backups: Backups): string {
  const [problem, setProblem] = useState("");

  useEffect(() => {
    // True at the start, because the last visit may have ended before its changes were backed up.
    let changed = true;
    const onChange = (parts: object) => {
      if (Object.keys(parts).some((k) => k.startsWith("idb://practice/"))) changed = true;
    };
    const check = async () => {
      if (!changed) return;
      try {
        if (Date.now() - (await backups.lastAt()) < EVERY_MS) return;
        // One tab at a time, or two open tabs would each save the same backup.
        await navigator.locks.request("backup", { ifAvailable: true }, async (lock) => {
          if (!lock) return;
          changed = false;
          await backups.take("auto");
        });
        setProblem("");
      } catch (error) {
        changed = true;
        setProblem(error instanceof Error && error.name === "QuotaExceededError" ? "The browser is out of space for backups." : "The last automatic backup failed.");
      }
    };

    Dexie.on("storagemutated", onChange);
    void check();
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      Dexie.on("storagemutated").unsubscribe(onChange);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [backups]);

  return problem;
}
