import "fake-indexeddb/auto";
import { beforeEach, expect, it } from "vitest";
import { BackupDb, Backups, outdated, parseBackup } from "@/lib/backup";
import { builtIn } from "@/lib/builtin";
import { PracticeDb } from "@/lib/db";
import { Store } from "@/lib/store";
import { DAY, NOW } from "./helpers";

let store: Store;
let backups: Backups;
let n = 0;
let now = NOW;

beforeEach(() => {
  now = NOW;
  const db = new PracticeDb(`b-${++n}`);
  store = new Store(db);
  backups = new Backups(db, new BackupDb(`bb-${n}`), () => now);
});

const fill = async () => {
  await store.saveProblem(builtIn("two-sum", NOW)!);
  await store.saveNote("two-sum", "Look for the partner", NOW);
  await store.addAttempt({ slug: "two-sum", lang: "javascript", code: "x", submittedAt: NOW, durationS: 60, usedHelp: false }, null);
};

it("puts everything back from a file, and can undo that", async () => {
  await fill();
  const file = JSON.stringify(await backups.read());
  await store.saveNote("two-sum", "Changed", NOW);
  await store.saveProblem(builtIn("3sum", NOW)!);

  await backups.restore(parseBackup(file));
  expect(await store.note("two-sum")).toBe("Look for the partner");
  expect(await store.problem("3sum")).toBeNull();
  expect(await store.attempts()).toHaveLength(1);

  const [before] = await backups.store.backups.toArray();
  expect(before).toMatchObject({ reason: "before restore", problems: 2, notes: 1, attempts: 1 });
  await backups.restore(before.data);
  expect(await store.note("two-sum")).toBe("Changed");
});

it("doesn't save empty backups", async () => {
  expect(await backups.take("auto")).toBe(false);
  await fill();
  expect(await backups.take("auto")).toBe(true);
  expect(await backups.lastAt()).toBe(NOW);
});

it("turns away files it can't read, before anything changes", async () => {
  await fill();
  const good = await backups.read();
  expect(() => parseBackup("hello")).toThrow(/isn't a backup/);
  expect(() => parseBackup("null")).toThrow(/isn't a backup/);
  expect(() => parseBackup(JSON.stringify({ ...good, version: 99 }))).toThrow(/newer version/);
  const damaged = structuredClone(good);
  (damaged.tables.attempts[0] as { status: string }).status = "won";
  expect(() => parseBackup(JSON.stringify(damaged))).toThrow(/attempts can't be read/);
});

it("keeps the newest five and one a day for two weeks", () => {
  const all = Array.from({ length: 30 * 4 }, (_, i) => ({ id: i, savedAt: NOW - i * (DAY / 4) }));
  const gone = new Set(outdated(all, NOW));
  const kept = all.filter((b) => !gone.has(b.id));
  expect(kept.slice(0, 5).map((b) => b.id)).toEqual([0, 1, 2, 3, 4]);
  expect(kept.length).toBeGreaterThanOrEqual(15);
  expect(kept.length).toBeLessThanOrEqual(20);
  expect(kept.every((b) => NOW - b.savedAt <= 14 * DAY)).toBe(true);
});
