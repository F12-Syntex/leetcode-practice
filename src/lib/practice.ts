import { builtIn } from "./builtin";
import type { LeetCode } from "./leetcode/api";
import type { FetchedProblem, PastSubmission } from "./leetcode/client";
import { LeetCodeError } from "./leetcode/error";
import { acceptsAnyOrder, parseCases, parseSignature } from "./run/cases";
import { explainError } from "./explain-error";
import type { NewAttempt, Store } from "./store";
import type { Attempt, Problem, RunResult, StartedProblem } from "./types";

/** Most problems one sync looks up one by one, for the few that LeetCode's progress list leaves out. */
const MAX_PROBLEMS = 10;
/** Most unfinished verdicts one sync asks for. */
const MAX_VERDICTS = 10;
/** How long to wait for LeetCode when there is a built-in copy to show instead. */
const PATIENCE_MS = 6_000;

const HISTORY_DONE = "historyDone";

export interface SyncResult {
  added: number;
  updated: number;
  /** Problems whose name and level are still to be fetched. */
  waitingForDetails: number;
}

/** How much of the LeetCode history is saved, while a first import runs. */
export interface SyncProgress {
  read: number;
  total: number;
}

/** What the app can do. The screens call this and never the store or LeetCode directly. */
export class Practice {
  constructor(
    readonly store: Store,
    private readonly leetcode: LeetCode,
    private readonly now: () => number = Date.now,
  ) {}

  /** Opens a problem from the saved copy, or fetches it once. Falls back to a built-in copy. */
  async open(slug: string): Promise<Problem> {
    const saved = await this.store.problem(slug);
    if (saved && saved.source !== "outline") return saved;
    const spare = builtIn(slug, this.now());
    if (!spare) return this.fetchProblem(slug);

    const fetched = this.leetcode.problem(slug).then((p) => this.toProblem(p));
    const late = new Promise<null>((r) => setTimeout(() => r(null), PATIENCE_MS));
    const problem = (await Promise.race([fetched, late]).catch(() => null)) ?? spare;
    await this.store.saveProblem(problem);
    return problem;
  }

  /** Gets the problem from LeetCode and replaces the saved copy. */
  async fetchProblem(slug: string): Promise<Problem> {
    const problem = this.toProblem(await this.leetcode.problem(slug));
    await this.store.saveProblem(problem);
    return problem;
  }

  search(query: string) {
    return this.leetcode.search(query);
  }

  /** LeetCode's own Run, for languages the browser can't run. */
  async runThere(problem: Problem, lang: string, code: string): Promise<RunResult> {
    const { questionId, cases, slug } = problem.questionId ? problem : await this.fetchProblem(problem.slug);
    const r = await this.leetcode.run({ slug, questionId, lang, code, tests: cases.map((c) => c.input).join("\n") });
    return {
      ok: r.passed,
      error: r.detail || (r.answers.length ? null : r.verdict),
      line: r.detail ? explainError(r.detail, code).line : null,
      cases: r.detail
        ? []
        : cases.map((c, i) => {
            const expected = r.expected[i] ?? c.expected;
            const got = r.answers[i] ?? "";
            return { got, expected, ok: r.passed || got === expected, printed: "" };
          }),
    };
  }

  /** Saves the attempt, submits it, then saves the verdict. The attempt is kept whatever happens. */
  async submit(input: Omit<NewAttempt, "submittedAt">, examples: RunResult | null, connected: boolean): Promise<Attempt> {
    const id = await this.store.addAttempt({ ...input, submittedAt: this.now() }, examples);
    if (!connected) {
      await this.store.markUnsent(id, "LeetCode isn't connected");
      return (await this.store.attempt(id))!;
    }
    return this.send(id);
  }

  /** Sends a saved attempt to LeetCode. */
  async send(id: number): Promise<Attempt> {
    const attempt = (await this.store.attempt(id))!;
    if (attempt.leetcodeId) return attempt;
    let sent = false;
    try {
      const problem = await this.open(attempt.slug);
      const { questionId } = problem.questionId ? problem : await this.fetchProblem(attempt.slug);
      const { slug, lang, code } = attempt;
      const leetcodeId = await this.leetcode.submit({ slug, lang, code, questionId });
      sent = true;
      await this.store.markJudging(id, leetcodeId);
      await this.store.saveVerdict(id, await this.leetcode.judge(leetcodeId));
    } catch (error) {
      if (!(error instanceof LeetCodeError)) throw error;
      // Once sent, it stays as "judging" and the next sync collects the verdict.
      if (!sent) await this.store.markUnsent(id, error.message);
    }
    return (await this.store.attempt(id))!;
  }

  /**
   * Reads the user's own submission history: new submissions first, then all older history that no
   * sync has reached yet. Each page is saved as it arrives, so an interrupted sync carries on later.
   */
  async sync(onProgress: (p: SyncProgress) => void = () => {}): Promise<SyncResult> {
    const { store } = this;
    const result: SyncResult = { added: 0, updated: 0, waitingForDetails: 0 };
    let started: Promise<StartedProblem[]> | undefined;
    const startedProblems = () => (started ??= this.startedProblems());

    /** The app only shows tries whose problem it knows, so the names go in along with the tries. */
    const keep = async (items: PastSubmission[]) => {
      const known = await store.knownProblems();
      const isNew = items.some((i) => !known.has(i.slug));
      const outlines = isNew ? (await startedProblems()).map((p) => this.toOutline(p)) : [];
      await store.db.transaction("rw", store.db.attempts, store.db.problems, async () => {
        for (const item of items) {
          const change = await store.importSubmission(item);
          if (change !== "known") result[change]++;
        }
        await store.addOutlines(outlines);
      });
    };

    if ((await store.syncedCount()) > 0) {
      // Saved only once it joins up with what we have, so an interrupted sync leaves no gap.
      const fresh: PastSubmission[] = [];
      for (let more = true, joined = false; more && !joined; ) {
        const page = await this.leetcode.submissions(fresh.length);
        fresh.push(...page.items);
        joined = (await Promise.all(page.items.map((i) => store.isSynced(i.leetcodeId)))).some(Boolean);
        more = page.more && page.items.length > 0;
      }
      await keep(fresh);
    }

    if (!(await store.setting(HISTORY_DONE))) {
      const total = (await startedProblems()).reduce((sum, p) => sum + p.submissions, 0);
      let read = await store.syncedCount();
      onProgress({ read, total });
      for (let more = true; more; ) {
        const page = await this.leetcode.submissions(read);
        await keep(page.items);
        // Counted by page, not by what is saved: a submission made meanwhile shifts the pages, and
        // one that repeats must not keep us in the same place.
        read += page.items.length;
        more = page.more && page.items.length > 0;
        onProgress({ read, total });
      }
      await store.saveSetting(HISTORY_DONE, this.now());
    }

    // The history stops at what we already have, so a verdict that came in late needs its own request.
    for (const { id, leetcodeId } of (await store.judging()).slice(0, MAX_VERDICTS)) {
      try {
        const verdict = await this.leetcode.verdict(leetcodeId);
        if (!verdict) continue;
        await store.saveVerdict(id, verdict);
        result.updated++;
      } catch (error) {
        if (!(error instanceof LeetCodeError) || error.kind !== "not_found") throw error;
      }
    }

    // Tries saved by an earlier sync can still be without their problem.
    if ((await store.slugsWithoutProblem()).length) {
      await store.addOutlines((await startedProblems()).map((p) => this.toOutline(p)));
    }
    for (const slug of (await store.slugsWithoutProblem()).slice(0, MAX_PROBLEMS)) {
      try {
        await this.fetchProblem(slug);
      } catch (error) {
        if (!(error instanceof LeetCodeError) || !["not_found", "paid_only"].includes(error.kind)) throw error;
        await store.markUnavailable(slug);
      }
    }
    result.waitingForDetails = (await store.slugsWithoutProblem()).length;
    return result;
  }

  /** Every problem the user has submitted to, a hundred per request. */
  private async startedProblems(): Promise<StartedProblem[]> {
    const all: StartedProblem[] = [];
    try {
      for (;;) {
        const page = await this.leetcode.progress(all.length);
        all.push(...page.problems);
        if (!page.problems.length || all.length >= page.total) return all;
      }
    } catch (error) {
      // Tries matter more than names. Without this list, the names are looked up one by one.
      if (error instanceof LeetCodeError && error.kind === "changed") return all;
      throw error;
    }
  }

  private toOutline({ slug, number, title, difficulty, skills }: StartedProblem): Problem {
    return {
      slug,
      number,
      title,
      difficulty,
      skills,
      questionId: "",
      content: "",
      snippets: [],
      signature: null,
      cases: [],
      anyOrder: false,
      source: "outline",
      fetchedAt: this.now(),
    };
  }

  private toProblem({ exampleTests, metaData, ...p }: FetchedProblem): Problem {
    const signature = parseSignature(metaData);
    return {
      ...p,
      signature,
      cases: parseCases(exampleTests, p.content, signature),
      anyOrder: acceptsAnyOrder(p.content),
      source: "leetcode",
      fetchedAt: this.now(),
    };
  }
}
