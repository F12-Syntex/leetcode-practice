import Dexie, { type EntityTable } from "dexie";
import type { PracticeDb } from "./db";

export const FORMAT = "leetcode-practice";
const VERSION = 1;
const TABLES = ["problems", "attempts", "notes", "drafts", "sessions", "settings", "unavailable"] as const;
type TableName = (typeof TABLES)[number];

export interface BackupData {
  format: typeof FORMAT;
  version: number;
  savedAt: number;
  tables: Record<TableName, unknown[]>;
}

export type BackupReason = "auto" | "manual" | "before restore";

export interface Backup {
  id: number;
  savedAt: number;
  reason: BackupReason;
  problems: number;
  attempts: number;
  notes: number;
  data: BackupData;
}

/** Kept apart from the main database, so damage to that one doesn't take the backups with it. */
export class BackupDb extends Dexie {
  backups!: EntityTable<Backup, "id">;

  constructor(name = "practice-backups") {
    super(name);
    this.version(1).stores({ backups: "++id, savedAt" });
  }
}

export class BackupError extends Error {}

export const EVERY_MS = 30 * 60_000;
const DAY = 86_400_000;
const NEWEST = 5;
const DAYS = 14;

/** Which backups to delete: all but the newest five and the last one of each day for two weeks. */
export function outdated(backups: Pick<Backup, "id" | "savedAt">[], now: number): number[] {
  const sorted = [...backups].sort((a, b) => b.savedAt - a.savedAt || b.id - a.id);
  const keep = new Set(sorted.slice(0, NEWEST).map((b) => b.id));
  const days = new Set<string>();
  for (const b of sorted) {
    const day = new Date(b.savedAt).toDateString();
    if (days.has(day) || now - b.savedAt > DAYS * DAY) continue;
    days.add(day);
    keep.add(b.id);
  }
  return sorted.filter((b) => !keep.has(b.id)).map((b) => b.id);
}

export class Backups {
  constructor(
    private readonly db: PracticeDb,
    readonly store: BackupDb,
    private readonly now: () => number = Date.now,
  ) {}

  /** Everything in the app, read in one go so that the parts match. */
  read(): Promise<BackupData> {
    return this.db.transaction("r", TABLES.map((t) => this.db.table(t)), async () => {
      const rows = await Promise.all(TABLES.map((t) => this.db.table(t).toArray()));
      const tables = Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) as BackupData["tables"];
      return { format: FORMAT, version: VERSION, savedAt: this.now(), tables };
    });
  }

  /** Saves a backup. Returns false when there is nothing worth keeping yet. */
  async take(reason: BackupReason): Promise<boolean> {
    const data = await this.read();
    const { problems, attempts, notes } = data.tables;
    if (!problems.length && !attempts.length) return false;
    await this.store.transaction("rw", this.store.backups, async () => {
      await this.store.backups.add({
        savedAt: data.savedAt,
        reason,
        problems: problems.length,
        attempts: attempts.length,
        notes: notes.filter((n) => (n as { body: string }).body.trim()).length,
        data,
      } as Backup);
      await this.store.backups.bulkDelete(outdated(await this.store.backups.toArray(), this.now()));
    });
    return true;
  }

  async lastAt(): Promise<number> {
    return (await this.store.backups.orderBy("savedAt").last())?.savedAt ?? 0;
  }

  /** Puts everything back as it was in `data`. The current state is backed up first. */
  async restore(data: BackupData) {
    await this.take("before restore");
    const { db } = this;
    await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
      for (const name of TABLES) {
        await db.table(name).clear();
        await db.table(name).bulkPut(data.tables[name]);
      }
    });
  }
}

type Row = Record<string, unknown>;
const isText = (...keys: string[]) => (r: Row) => keys.every((k) => typeof r[k] === "string");
const STATUSES = ["unchecked", "judging", "accepted", "failed"];
const LEVELS = ["Easy", "Medium", "Hard"];

const CHECKS: Record<TableName, (row: Row) => boolean> = {
  problems: (r) =>
    isText("slug", "number", "title", "content", "questionId")(r) && LEVELS.includes(r.difficulty as string) &&
    [r.skills, r.snippets, r.cases].every(Array.isArray),
  attempts: (r) =>
    isText("slug", "lang", "code", "verdict", "detail", "unsent")(r) && STATUSES.includes(r.status as string) &&
    typeof r.id === "number" && typeof r.submittedAt === "number",
  notes: isText("slug", "body"),
  drafts: isText("slug", "lang", "code"),
  sessions: (r) => isText("slug", "lang")(r) && typeof r.activeMs === "number",
  settings: isText("key"),
  unavailable: isText("slug"),
};

/** Reads a backup file, checking every row so that a damaged file is turned away before anything changes. */
export function parseBackup(text: string): BackupData {
  let data: BackupData;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError("That file isn't a backup from this app.");
  }
  if (data?.format !== FORMAT || typeof data.tables !== "object" || !data.tables) {
    throw new BackupError("That file isn't a backup from this app.");
  }
  if (!(data.version <= VERSION)) throw new BackupError("That backup is from a newer version of this app. Update the app, then try again.");
  for (const name of TABLES) {
    const rows = data.tables[name];
    const fine = Array.isArray(rows) && rows.every((r) => typeof r === "object" && r !== null && CHECKS[name](r as Row));
    if (!fine) throw new BackupError(`That backup is damaged: its ${name} can't be read. Nothing was changed.`);
  }
  return data;
}
