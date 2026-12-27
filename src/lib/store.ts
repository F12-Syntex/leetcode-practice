import { mergeNote } from "./auto-note";
import type { PracticeDb, AttemptRow, Session, Taught } from "./db";
import type { PastSubmission, Verdict } from "./leetcode/client";
import type { Attempt, AttemptStatus, Problem, RunResult } from "./types";

/** How far apart our clock and LeetCode's may put the same submission. */
const SAME_SUBMISSION_MS = 10 * 60_000;

export interface NewAttempt {
  slug: string;
  lang: string;
  code: string;
  submittedAt: number;
  /** Null when no code was written here, such as code that was only pasted or loaded. */
  durationS: number | null;
  usedHelp: boolean;
}

/** Reads and writes the browser's database. */
export class Store {
  constructor(readonly db: PracticeDb) {}

  async saveProblem(p: Problem) {
    await this.db.problems.put(p);
  }

  async problem(slug: string): Promise<Problem | null> {
    return (await this.db.problems.get(slug)) ?? null;
  }

  /** Takes a problem off the list. Refuses once there are attempts, because those are never lost. */
  async removeProblem(slug: string) {
    const { db } = this;
    await db.transaction("rw", [db.problems, db.attempts, db.drafts, db.sessions, db.notes, db.taught], async () => {
      if (await db.attempts.where({ slug }).count()) return;
      await Promise.all([db.problems.delete(slug), db.drafts.where({ slug }).delete(), db.sessions.delete(slug), db.notes.delete(slug), db.taught.where({ slug }).delete()]);
    });
  }

  async knownProblems(): Promise<Set<string>> {
    return new Set(await this.db.problems.toCollection().primaryKeys());
  }

  /** Adds the problems that have attempts and aren't saved yet. A saved copy is never replaced. */
  async addOutlines(outlines: Problem[]) {
    await this.db.transaction("rw", this.db.attempts, this.db.problems, async () => {
      const known = await this.knownProblems();
      const tried = new Set(await this.db.attempts.orderBy("slug").uniqueKeys());
      await this.db.problems.bulkAdd(outlines.filter((p) => tried.has(p.slug) && !known.has(p.slug)));
    });
  }

  /** Problems with attempts whose details have not been fetched yet, newest attempt first. */
  async slugsWithoutProblem(): Promise<string[]> {
    const known = new Set([
      ...(await this.knownProblems()),
      ...(await this.db.unavailable.toCollection().primaryKeys()),
    ]);
    const slugs = (await this.db.attempts.orderBy("submittedAt").reverse().toArray()).map((a) => a.slug);
    return [...new Set(slugs)].filter((s) => !known.has(s));
  }

  /** Saves an attempt before it goes to LeetCode, so a failed request can't lose it. */
  async addAttempt(a: NewAttempt, examples: RunResult | null): Promise<number> {
    const row: Omit<AttemptRow, "id"> = {
      ...a,
      leetcodeId: null,
      status: examples ? (examples.ok ? "accepted" : "failed") : "unchecked",
      checkedBy: examples ? "examples" : null,
      ...describeExamples(examples),
      unsent: "Not sent yet",
      runtime: "",
      memory: "",
      synced: 0,
    };
    return (await this.db.attempts.add(row as AttemptRow)) as number;
  }

  async markUnsent(id: number, reason: string) {
    await this.db.attempts.where({ id }).and((a) => a.leetcodeId === null).modify({ unsent: reason });
  }

  async markJudging(id: number, leetcodeId: string) {
    await this.db.attempts.update(id, { status: "judging", checkedBy: null, verdict: "", detail: "", unsent: "", leetcodeId });
  }

  async saveVerdict(id: number, { accepted, ...v }: Verdict) {
    await this.db.attempts.update(id, { ...v, status: accepted ? "accepted" : "failed", checkedBy: "leetcode" });
  }

  async attempt(id: number): Promise<Attempt | null> {
    return (await this.db.attempts.get(id)) ?? null;
  }

  async attempts(slug?: string): Promise<Attempt[]> {
    const rows = await (slug ? this.db.attempts.where({ slug }) : this.db.attempts).toArray();
    return rows.sort(byTime);
  }

  /** Attempts LeetCode has received but not given a verdict we know of, newest first. */
  async judging(): Promise<{ id: number; leetcodeId: string }[]> {
    const rows = await this.db.attempts.where({ status: "judging" }).toArray();
    return rows.sort(byTime).reverse().flatMap(({ id, leetcodeId }) => (leetcodeId ? [{ id, leetcodeId }] : []));
  }

  /** Brings in one submission from LeetCode. Returns what changed. */
  importSubmission(s: PastSubmission): Promise<"added" | "updated" | "known"> {
    const { attempts } = this.db;
    const status: AttemptStatus =
      s.verdict === "Accepted" ? "accepted" : !s.verdict || /pending|judging/i.test(s.verdict) ? "judging" : "failed";
    const judged = {
      leetcodeId: s.leetcodeId,
      status,
      checkedBy: status === "judging" ? null : ("leetcode" as const),
      verdict: s.verdict,
      runtime: s.runtime,
      memory: s.memory,
      unsent: "",
      synced: 1 as const,
    };

    return this.db.transaction("rw", attempts, async () => {
      const same = await attempts.where({ leetcodeId: s.leetcodeId }).first();
      if (same) {
        if (same.status !== "judging" || status === "judging") {
          await attempts.update(same.id, { synced: 1 });
          return "known";
        }
        await attempts.update(same.id, judged);
        return "updated";
      }

      // LeetCode can receive a submission while its reply to us gets lost. Match it by code and time.
      const distance = (a: Attempt) => Math.abs(a.submittedAt - s.submittedAt);
      const [lost] = (
        await attempts
          .where({ slug: s.slug })
          .and((a) => a.leetcodeId === null && a.lang === s.lang && a.code === s.code && distance(a) < SAME_SUBMISSION_MS)
          .toArray()
      ).sort((a, b) => distance(a) - distance(b));
      if (lost) {
        await attempts.update(lost.id, { ...judged, detail: "", passed: null, total: null });
        return "updated";
      }

      await attempts.add({
        ...judged,
        slug: s.slug,
        lang: s.lang,
        code: s.code,
        submittedAt: s.submittedAt,
        detail: "",
        durationS: null,
        usedHelp: false,
        passed: null,
        total: null,
      } as AttemptRow);
      return "added";
    });
  }

  /** Attempts already seen in LeetCode's history. They always form one unbroken run from the newest. */
  syncedCount(): Promise<number> {
    return this.db.attempts.where({ synced: 1 }).count();
  }

  async isSynced(leetcodeId: string): Promise<boolean> {
    return (await this.db.attempts.where({ leetcodeId }).first())?.synced === 1;
  }

  async markUnavailable(slug: string) {
    await this.db.unavailable.put({ slug });
  }

  async setting<T>(key: string): Promise<T | undefined> {
    return (await this.db.settings.get(key))?.value as T | undefined;
  }

  async saveSetting(key: string, value: unknown) {
    await this.db.settings.put({ key, value });
  }

  /** Works out a new value from the one that is kept, without losing a change made at the same moment. */
  async updateSetting<T>(key: string, change: (kept: T | undefined) => T) {
    await this.db.transaction("rw", this.db.settings, async () => {
      await this.db.settings.put({ key, value: change((await this.db.settings.get(key))?.value as T | undefined) });
    });
  }

  async note(slug: string): Promise<string> {
    return (await this.db.notes.get(slug))?.body ?? "";
  }

  async saveNote(slug: string, body: string, now: number) {
    await this.db.transaction("rw", this.db.notes, async () => {
      const old = await this.db.notes.get(slug);
      await this.db.notes.put({ ...old, slug, body, updatedAt: now });
    });
  }

  /** Puts a note the AI wrote with your own. Returns the note from before, or null when it was left as it is. */
  async saveWrittenNote(slug: string, text: string, now: number): Promise<string | null> {
    return this.db.transaction("rw", this.db.notes, async () => {
      const old = await this.db.notes.get(slug);
      const body = mergeNote(old?.body ?? "", old?.written, text);
      if (body === null) return null;
      await this.db.notes.put({ slug, body, updatedAt: now, written: text });
      return old?.body ?? "";
    });
  }

  async draft(slug: string, lang: string): Promise<string | null> {
    return (await this.db.drafts.get([slug, lang]))?.code ?? null;
  }

  async saveDraft(slug: string, lang: string, code: string, now: number) {
    await this.db.drafts.put({ slug, lang, code, updatedAt: now });
  }

  async taught(slug: string, kind: string, lang: string): Promise<Taught | null> {
    return (await this.db.taught.get([slug, kind, lang])) ?? null;
  }

  /** The review of this code, whichever try it was made for. */
  async review(slug: string, lang: string, code: string): Promise<Taught | null> {
    return (await this.db.taught.where({ slug }).filter((t) => t.kind === "review" && t.lang.startsWith(`${lang}:`) && t.code === code).first()) ?? null;
  }

  /** Replaces what was kept for the same problem, kind and language. */
  async saveTaught(taught: Taught) {
    await this.db.taught.put(taught);
  }

  async session(slug: string): Promise<Session | null> {
    return (await this.db.sessions.get(slug)) ?? null;
  }

  /** Changes part of a sitting, starting one if there is none. */
  async updateSession(slug: string, change: (s: Session) => Partial<Session>) {
    await this.db.transaction("rw", this.db.sessions, async () => {
      const s = (await this.db.sessions.get(slug)) ?? { slug, lang: "", activeMs: 0, usedHelp: false };
      await this.db.sessions.put({ ...s, ...change(s) });
    });
  }
}

const byTime = (a: Attempt, b: Attempt) => a.submittedAt - b.submittedAt || a.id - b.id;

function describeExamples(run: RunResult | null): Pick<Attempt, "verdict" | "detail" | "passed" | "total"> {
  if (!run) return { verdict: "", detail: "", passed: null, total: null };
  const passed = run.cases.filter((c) => c.ok !== false).length;
  const total = run.cases.length;
  if (run.error) return { verdict: "Error", detail: run.error, passed, total: null };
  if (run.ok) return { verdict: "Passed the examples", detail: "", passed, total };
  const bad = run.cases.findIndex((c) => c.ok === false);
  const { got, expected } = run.cases[bad];
  return {
    verdict: `Wrong on example ${bad + 1}`,
    detail: `Your answer:\n${got}\n\nExpected:\n${expected}`,
    passed,
    total,
  };
}
