"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Status } from "@/app/api/status/route";
import { BackupDb, Backups } from "@/lib/backup";
import { PracticeDb } from "@/lib/db";
import { remote } from "@/lib/leetcode/remote";
import { buildLibrary, type Library } from "@/lib/library";
import { Practice } from "@/lib/practice";
import { Store } from "@/lib/store";
import { useAutoBackup } from "./use-auto-backup";
import { useLeetCodeSync, type SyncState } from "./use-leetcode-sync";

const db = new PracticeDb();
export const store = new Store(db);
export const practice = new Practice(store, remote);
export const backups = new Backups(db, new BackupDb());

export const SETTINGS = { lastOpened: "lastOpened", lang: "lang", hiddenColumns: "hiddenColumns", editor: "editor", model: "model", autoNotes: "autoNotes", steps: "steps", aiUse: "aiUse" } as const;

/** Which window is open. */
export type OpenWindow = "new" | null;

interface AppState {
  /** Null while the database is being read. */
  library: Library | null;
  /** Null until the server has said what is set up. */
  status: Status | null;
  /** Asks the server again straight away, after changing what is set up. */
  refresh: () => Promise<void>;
  /** Set when the browser won't let us store anything. */
  broken: string;
  backupProblem: string;
  /** Lives here because a first sync takes minutes, and you can leave the screen while it runs. */
  sync: SyncState;
  window: OpenWindow;
  show: (w: OpenWindow) => void;
  /** Opens a problem, adding it to the list if it is new. */
  open: (slug: string) => void;
}

const Context = createContext<AppState | null>(null);

const STATUS_MS = 3_000;
const noChanges = () => () => {};

export function useApp(): AppState {
  const state = useContext(Context);
  if (!state) throw new Error("useApp needs AppProvider above it");
  // Parts of a page wake up at different times. One that wakes after the data arrived still has to start
  // from what the server drew, or React throws its HTML away.
  const awake = useSyncExternalStore(noChanges, () => true, () => false);
  return useMemo(() => (awake ? state : { ...state, library: null, status: null, broken: "" }), [awake, state]);
}

/** A saved setting that updates everywhere when it changes. Undefined while it is being read. */
export function useSetting<T>(key: string, fallback: T): [T | undefined, (value: T) => void] {
  const value = useLiveQuery(async () => (await store.setting<T>(key)) ?? fallback, [key]);
  return [value, useCallback((v: T) => void store.saveSetting(key, v), [key])];
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [open, show] = useState<OpenWindow>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [tick, setTick] = useState(0);
  const backupProblem = useAutoBackup(backups);
  const sync = useLeetCodeSync(practice);

  // Redo dates change at midnight, so a tab left open has to count again.
  useEffect(() => {
    const again = () => document.visibilityState === "visible" && setTick((t) => t + 1);
    const timer = setInterval(again, 10 * 60_000);
    document.addEventListener("visibilitychange", again);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
    };
  }, []);

  const refresh = useCallback(async () => {
    const next: Status = await fetch("/api/status", { method: "POST" })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .catch(() => ({ leetcode: "missing", ai: false, extension: "" }));
    setStatus((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);

  useEffect(() => {
    void navigator.storage?.persist?.();
    // The extension can come and go while the app is open, so this keeps asking its own server.
    const ask = () => void (document.visibilityState === "visible" && refresh());
    ask();
    const timer = setInterval(ask, STATUS_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [refresh]);

  const read = useLiveQuery(async () => {
    try {
      const [problems, attempts, notes] = await Promise.all([db.problems.toArray(), db.attempts.toArray(), db.notes.toArray()]);
      return { library: buildLibrary(problems, attempts, notes, Date.now()), broken: "" };
    } catch (error) {
      return { library: null, broken: error instanceof Error ? error.message : String(error) };
    }
  }, [tick]);

  const state = useMemo<AppState>(
    () => ({
      library: read?.library ?? null,
      broken: read?.broken ?? "",
      status,
      refresh,
      backupProblem,
      sync,
      window: open,
      show,
      open: (slug) => {
        show(null);
        router.push(`/problems/${slug}`);
      },
    }),
    [read, status, refresh, backupProblem, sync, open, router],
  );

  return <Context value={state}>{children}</Context>;
}
