import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { PastSubmission, Verdict } from "./leetcode/client";
import type { Attempt, AttemptStatus, Difficulty, Problem } from "./types";

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS problems (
  slug TEXT PRIMARY KEY, number TEXT NOT NULL, question_id TEXT NOT NULL, title TEXT NOT NULL,
  difficulty TEXT NOT NULL, skills TEXT NOT NULL, content TEXT NOT NULL, snippets TEXT NOT NULL,
  example_tests TEXT NOT NULL, fetched_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL, leetcode_id TEXT UNIQUE, status TEXT NOT NULL,
  verdict TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL, code TEXT NOT NULL,
  submitted_at INTEGER NOT NULL, duration_s INTEGER, used_help INTEGER NOT NULL DEFAULT 0,
  runtime TEXT NOT NULL DEFAULT '', memory TEXT NOT NULL DEFAULT '', passed INTEGER, total INTEGER,
  synced INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS attempts_by_problem ON attempts (slug, submitted_at);
CREATE TABLE IF NOT EXISTS notes (slug TEXT PRIMARY KEY, body TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS unavailable (slug TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY, slug TEXT NOT NULL, attempt_id INTEGER REFERENCES attempts (id),
  kind TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL
);
`;

/** How far apart our clock and LeetCode's may put the same submission. */
const SAME_SUBMISSION_MS = 10 * 60_000;

type Row = Record<string, string | number | null>;

export interface NewAttempt {
  slug: string;
  lang: string;
  code: string;
  submittedAt: number;
  durationS: number;
  usedHelp: boolean;
}

export interface Feedback {
  id: number;
  kind: string;
  body: string;
  attemptId: number | null;
  createdAt: number;
}

export class Store {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(SCHEMA);
  }

  close() {
    this.db.close();
  }

  saveProblem(p: Problem) {
    this.db
      .prepare(
        `INSERT INTO problems VALUES (?,?,?,?,?,?,?,?,?,?)
         ON CONFLICT (slug) DO UPDATE SET number=excluded.number, question_id=excluded.question_id,
           title=excluded.title, difficulty=excluded.difficulty, skills=excluded.skills, content=excluded.content,
           snippets=excluded.snippets, example_tests=excluded.example_tests, fetched_at=excluded.fetched_at`,
      )
      .run(p.slug, p.number, p.questionId, p.title, p.difficulty, JSON.stringify(p.skills), p.content,
        JSON.stringify(p.snippets), p.exampleTests, p.fetchedAt);
  }

  problem(slug: string): Problem | null {
    const row = this.db.prepare("SELECT * FROM problems WHERE slug = ?").get(slug) as Row | undefined;
    return row ? toProblem(row) : null;
  }

  problems(): Problem[] {
    return (this.db.prepare("SELECT * FROM problems").all() as Row[]).map(toProblem);
  }

  /** Problems with attempts whose details have not been fetched yet, newest attempt first. */
  slugsWithoutProblem(): string[] {
    const rows = this.db
      .prepare(
        `SELECT slug FROM attempts WHERE slug NOT IN (SELECT slug FROM problems) AND slug NOT IN (SELECT slug FROM unavailable)
         GROUP BY slug ORDER BY MAX(submitted_at) DESC`,
      )
      .all() as Row[];
    return rows.map((r) => String(r.slug));
  }

  /** Saves an attempt before it goes to LeetCode, so a failed request can't lose it. */
  addAttempt(a: NewAttempt): number {
    const { lastInsertRowid } = this.db
      .prepare(
        `INSERT INTO attempts (slug, status, lang, code, submitted_at, duration_s, used_help)
         VALUES (?, 'not_sent', ?, ?, ?, ?, ?)`,
      )
      .run(a.slug, a.lang, a.code, a.submittedAt, a.durationS, a.usedHelp ? 1 : 0);
    return Number(lastInsertRowid);
  }

  markNotSent(id: number, reason: string) {
    this.db.prepare("UPDATE attempts SET verdict = ? WHERE id = ? AND leetcode_id IS NULL").run(reason, id);
  }

  markJudging(id: number, leetcodeId: string) {
    this.db.prepare("UPDATE attempts SET status = 'judging', verdict = '', leetcode_id = ? WHERE id = ?").run(leetcodeId, id);
  }

  saveVerdict(id: number, v: Verdict) {
    this.db
      .prepare(
        `UPDATE attempts SET status = ?, verdict = ?, detail = ?, runtime = ?, memory = ?, passed = ?, total = ? WHERE id = ?`,
      )
      .run(v.accepted ? "accepted" : "failed", v.verdict, v.detail, v.runtime, v.memory, v.passed, v.total, id);
  }

  attempt(id: number): Attempt | null {
    const row = this.db.prepare("SELECT * FROM attempts WHERE id = ?").get(id) as Row | undefined;
    return row ? toAttempt(row) : null;
  }

  attempts(slug?: string): Attempt[] {
    const rows = slug
      ? this.db.prepare("SELECT * FROM attempts WHERE slug = ? ORDER BY submitted_at, id").all(slug)
      : this.db.prepare("SELECT * FROM attempts ORDER BY submitted_at, id").all();
    return (rows as Row[]).map(toAttempt);
  }

  /** Attempts LeetCode has received but not given a verdict we know of, newest first. */
  judging(): { id: number; leetcodeId: string }[] {
    const rows = this.db
      .prepare(
        `SELECT id, leetcode_id FROM attempts WHERE status = 'judging' AND leetcode_id IS NOT NULL
         ORDER BY submitted_at DESC, id DESC`,
      )
      .all() as Row[];
    return rows.map((r) => ({ id: Number(r.id), leetcodeId: String(r.leetcode_id) }));
  }

  /** Brings in one submission from LeetCode. Returns what changed. */
  importSubmission(s: PastSubmission): "added" | "updated" | "known" {
    const status: AttemptStatus =
      s.verdict === "Accepted" ? "accepted" : !s.verdict || /pending|judging/i.test(s.verdict) ? "judging" : "failed";

    const same = this.db.prepare("SELECT * FROM attempts WHERE leetcode_id = ?").get(s.leetcodeId) as Row | undefined;
    if (same) this.db.prepare("UPDATE attempts SET synced = 1 WHERE id = ?").run(same.id);
    if (same && same.status !== "judging") return "known";

    // LeetCode can receive a submission while its reply to us gets lost. Match it by code and time.
    const lost = same
      ? undefined
      : (this.db
          .prepare(
            `SELECT * FROM attempts WHERE leetcode_id IS NULL AND slug = ? AND lang = ? AND code = ?
             AND ABS(submitted_at - ?) < ? ORDER BY ABS(submitted_at - ?) LIMIT 1`,
          )
          .get(s.slug, s.lang, s.code, s.submittedAt, SAME_SUBMISSION_MS, s.submittedAt) as Row | undefined);

    const row = same ?? lost;
    if (row) {
      if (same && status === "judging") return "known";
      this.db
        .prepare("UPDATE attempts SET leetcode_id = ?, status = ?, verdict = ?, runtime = ?, memory = ?, synced = 1 WHERE id = ?")
        .run(s.leetcodeId, status, s.verdict, s.runtime, s.memory, row.id);
      return "updated";
    }

    this.db
      .prepare(
        `INSERT INTO attempts (slug, leetcode_id, status, verdict, lang, code, submitted_at, runtime, memory, synced)
         VALUES (?,?,?,?,?,?,?,?,?,1)`,
      )
      .run(s.slug, s.leetcodeId, status, s.verdict, s.lang, s.code, s.submittedAt, s.runtime, s.memory);
    return "added";
  }

  /** Attempts already seen in LeetCode's history. They always form one unbroken run from the newest. */
  syncedCount(): number {
    return Number((this.db.prepare("SELECT COUNT(*) AS n FROM attempts WHERE synced = 1").get() as Row).n);
  }

  isSynced(leetcodeId: string): boolean {
    return this.db.prepare("SELECT 1 FROM attempts WHERE leetcode_id = ? AND synced = 1").get(leetcodeId) !== undefined;
  }

  /** Remembers a problem LeetCode won't show us, so it isn't asked for again. */
  markUnavailable(slug: string) {
    this.db.prepare("INSERT OR IGNORE INTO unavailable VALUES (?)").run(slug);
  }

  setting(key: string): string | null {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = ?").get(key) as Row | undefined;
    return row ? String(row.value) : null;
  }

  saveSetting(key: string, value: string) {
    this.db.prepare("INSERT INTO settings VALUES (?,?) ON CONFLICT (key) DO UPDATE SET value=excluded.value").run(key, value);
  }

  note(slug: string): string {
    const row = this.db.prepare("SELECT body FROM notes WHERE slug = ?").get(slug) as Row | undefined;
    return row ? String(row.body) : "";
  }

  saveNote(slug: string, body: string, now: number) {
    this.db
      .prepare(
        `INSERT INTO notes VALUES (?,?,?) ON CONFLICT (slug) DO UPDATE SET body=excluded.body, updated_at=excluded.updated_at`,
      )
      .run(slug, body, now);
  }

  addFeedback(slug: string, attemptId: number | null, kind: string, body: string, now: number) {
    this.db
      .prepare("INSERT INTO feedback (slug, attempt_id, kind, body, created_at) VALUES (?,?,?,?,?)")
      .run(slug, attemptId, kind, body, now);
  }

  feedback(slug: string): Feedback[] {
    const rows = this.db.prepare("SELECT * FROM feedback WHERE slug = ? ORDER BY created_at DESC, id DESC").all(slug) as Row[];
    return rows.map((r) => ({
      id: Number(r.id),
      kind: String(r.kind),
      body: String(r.body),
      attemptId: r.attempt_id === null ? null : Number(r.attempt_id),
      createdAt: Number(r.created_at),
    }));
  }
}

function toProblem(r: Row): Problem {
  return {
    slug: String(r.slug),
    number: String(r.number),
    questionId: String(r.question_id),
    title: String(r.title),
    difficulty: r.difficulty as Difficulty,
    skills: JSON.parse(String(r.skills)),
    content: String(r.content),
    snippets: JSON.parse(String(r.snippets)),
    exampleTests: String(r.example_tests),
    fetchedAt: Number(r.fetched_at),
  };
}

function toAttempt(r: Row): Attempt {
  const num = (v: string | number | null) => (v === null ? null : Number(v));
  return {
    id: Number(r.id),
    slug: String(r.slug),
    leetcodeId: r.leetcode_id === null ? null : String(r.leetcode_id),
    status: r.status as AttemptStatus,
    verdict: String(r.verdict),
    detail: String(r.detail),
    lang: String(r.lang),
    code: String(r.code),
    submittedAt: Number(r.submitted_at),
    durationS: num(r.duration_s),
    usedHelp: r.used_help === 1,
    runtime: String(r.runtime),
    memory: String(r.memory),
    passed: num(r.passed),
    total: num(r.total),
  };
}
