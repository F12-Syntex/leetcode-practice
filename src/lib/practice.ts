import { builtIn } from "./builtin";
import type { LeetCode } from "./leetcode/api";
import type { FetchedProblem, PastSubmission } from "./leetcode/client";
import { LeetCodeError } from "./leetcode/error";
import { acceptsAnyOrder, parseCases, parseSignature } from "./run/cases";
import type { NewAttempt, Store } from "./store";
import type { Attempt, Problem, RunResult } from "./types";

/** Most pages of history one press of Sync reads. There are 20 submissions on a page. */
const MAX_PAGES = 10;
/** Most missing problem descriptions one sync fetches, so an import never turns into a crawl. */
const MAX_PROBLEMS = 10;
/** Most unfinished verdicts one sync asks for. */
const MAX_VERDICTS = 10;
/** How long to wait for LeetCode when there is a built-in copy to show instead. */
const PATIENCE_MS = 6_000;

const HISTORY_DONE = "historyDone";

export interface SyncResult {
  added: number;
  updated: number;
  /** True when there is older history left. Syncing again carries on from there. */
  more: boolean;
  /** Attempts whose problem details are still to be fetched. */
  waitingForDetails: number;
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
    if (saved) return saved;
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
      line: Number(/\bline (\d+)/i.exec(r.detail)?.[1]) || null,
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
   * Reads the user's own submission history. New submissions first, then a stretch of older
   * history that no sync has reached yet.
   */
  async sync(): Promise<SyncResult> {
    const { store } = this;
    const result: SyncResult = { added: 0, updated: 0, more: false, waitingForDetails: 0 };
    const keep = async (items: PastSubmission[]) => {
      for (const item of items) {
        const change = await store.importSubmission(item);
        if (change !== "known") result[change]++;
      }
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
      await store.db.transaction("rw", store.db.attempts, () => keep(fresh));
    }

    if (!(await store.setting(HISTORY_DONE))) {
      result.more = true;
      for (let i = 0; i < MAX_PAGES && result.more; i++) {
        const page = await this.leetcode.submissions(await store.syncedCount());
        await store.db.transaction("rw", store.db.attempts, () => keep(page.items));
        result.more = page.more && page.items.length > 0;
      }
      if (!result.more) await store.saveSetting(HISTORY_DONE, this.now());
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
