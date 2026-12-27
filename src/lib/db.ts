import Dexie, { type EntityTable, type Table } from "dexie";
import type { Attempt, Problem } from "./types";

export interface AttemptRow extends Attempt {
  /** 1 once it has been seen in LeetCode's own history. */
  synced: 0 | 1;
}

export interface Note {
  slug: string;
  body: string;
  updatedAt: number;
  /** The part the AI wrote last, to tell whether it was changed since. */
  written?: string;
}

export interface Draft {
  slug: string;
  lang: string;
  code: string;
  updatedAt: number;
}

/** The sitting a problem is being solved in. It ends when the problem is accepted. */
export interface Session {
  slug: string;
  lang: string;
  activeMs: number;
  usedHelp: boolean;
}

/** Something the AI made for a problem, kept so that it is only asked for once. Not in backups: it can be made again. */
export interface Taught {
  slug: string;
  kind: string;
  lang: string;
  /** The code it is about. Empty when it is about the problem itself. */
  code: string;
  /** The answer as it came, read again each time so that a new version of the app can still use it. */
  answer: string;
  at: number;
  /** For a review: the other try it was compared with, and whether the better code was run and passed the examples. */
  other?: number | null;
  ran?: boolean;
}

export interface Setting {
  key: string;
  value: unknown;
}

export class PracticeDb extends Dexie {
  problems!: EntityTable<Problem, "slug">;
  attempts!: EntityTable<AttemptRow, "id">;
  notes!: EntityTable<Note, "slug">;
  drafts!: Table<Draft, [string, string]>;
  sessions!: EntityTable<Session, "slug">;
  taught!: Table<Taught, [string, string, string]>;
  settings!: EntityTable<Setting, "key">;
  /** Problems LeetCode won't show us, so they aren't asked for again. */
  unavailable!: EntityTable<{ slug: string }, "slug">;

  constructor(name = "practice") {
    super(name);
    this.version(1).stores({
      problems: "slug",
      attempts: "++id, slug, &leetcodeId, submittedAt, status, synced",
      notes: "slug",
      drafts: "[slug+lang], slug",
      sessions: "slug",
      settings: "key",
      unavailable: "slug",
    });
    this.version(2).stores({ taught: "[slug+kind+lang], slug" });
  }
}
