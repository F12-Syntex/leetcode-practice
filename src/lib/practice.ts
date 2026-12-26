import sanitizeHtml from "sanitize-html";
import { LeetCodeError, type LeetCodeClient, type PastSubmission } from "./leetcode/client";
import { reviewState, type ReviewState } from "./schedule";
import { scoreSkills, type SkillScore } from "./skills";
import type { NewAttempt, Store } from "./store";
import type { Attempt, Problem } from "./types";

/** Most pages of history one press of Sync reads. There are 20 submissions on a page. */
const MAX_PAGES = 10;
/** Most missing problem descriptions one sync fetches, so an import never turns into a crawl. */
const MAX_PROBLEMS = 10;
/** Most unfinished verdicts one sync asks for. */
const MAX_VERDICTS = 10;

const HISTORY_DONE = "history_done";

export interface ProblemRecord {
  problem: Problem;
  attempts: Attempt[];
  review: ReviewState;
}

export interface Overview {
  /** Longest overdue first. */
  due: ProblemRecord[];
  /** Most recently attempted first. */
  all: ProblemRecord[];
  skills: SkillScore[];
}

export interface SyncResult {
  added: number;
  updated: number;
  /** True when there is older history left. Syncing again carries on from there. */
  more: boolean;
  /** Attempts whose problem details are still to be fetched. */
  waitingForDetails: number;
}

/** What the app can do. The interface calls this and never the store or LeetCode directly. */
export class Practice {
  constructor(
    private readonly store: Store,
    private readonly leetcode: LeetCodeClient,
    private readonly now: () => number = Date.now,
  ) {}

  /** Opens a problem from the saved copy, or fetches it once from LeetCode. */
  async open(slug: string): Promise<Problem> {
    const saved = this.store.problem(slug);
    if (saved) return saved;
    const fetched = await this.leetcode.problem(slug);
    const problem = { ...fetched, content: cleanHtml(fetched.content), fetchedAt: this.now() };
    this.store.saveProblem(problem);
    return problem;
  }

  async run(input: { slug: string; lang: string; code: string; tests: string }) {
    const { questionId } = await this.open(input.slug);
    return this.leetcode.run({ ...input, questionId });
  }

  /** Saves the attempt, submits it, then saves the verdict. The attempt is kept whatever happens. */
  async submit(input: Omit<NewAttempt, "submittedAt">): Promise<Attempt> {
    const { questionId } = await this.open(input.slug);
    const id = this.store.addAttempt({ ...input, submittedAt: this.now() });
    let sent = false;
    try {
      const leetcodeId = await this.leetcode.submit({ ...input, questionId });
      sent = true;
      this.store.markJudging(id, leetcodeId);
      this.store.saveVerdict(id, await this.leetcode.judge(leetcodeId));
    } catch (error) {
      if (!(error instanceof LeetCodeError)) throw error;
      // Once sent, it stays as "judging" and the next sync collects the verdict.
      if (!sent) this.store.markNotSent(id, error.message);
    }
    return this.store.attempt(id)!;
  }

  /**
   * Reads the user's own submission history. New submissions first, then a stretch of older
   * history that no sync has reached yet.
   */
  async sync(): Promise<SyncResult> {
    const result: SyncResult = { added: 0, updated: 0, more: false, waitingForDetails: 0 };
    const keep = (items: PastSubmission[]) => {
      for (const item of items) {
        const change = this.store.importSubmission(item);
        if (change !== "known") result[change]++;
      }
    };

    if (this.store.syncedCount() > 0) {
      // Saved only once it joins up with what we have, so an interrupted sync leaves no gap.
      const fresh: PastSubmission[] = [];
      for (let more = true, joined = false; more && !joined; ) {
        const page = await this.leetcode.submissions(fresh.length);
        fresh.push(...page.items);
        joined = page.items.some((i) => this.store.isSynced(i.leetcodeId));
        more = page.more && page.items.length > 0;
      }
      keep(fresh);
    }

    if (this.store.setting(HISTORY_DONE) === null) {
      result.more = true;
      for (let i = 0; i < MAX_PAGES && result.more; i++) {
        const page = await this.leetcode.submissions(this.store.syncedCount());
        keep(page.items);
        result.more = page.more && page.items.length > 0;
      }
      if (!result.more) this.store.saveSetting(HISTORY_DONE, String(this.now()));
    }

    // The history stops at what we already have, so a verdict that came in late needs its own request.
    for (const { id, leetcodeId } of this.store.judging().slice(0, MAX_VERDICTS)) {
      try {
        const verdict = await this.leetcode.verdict(leetcodeId);
        if (!verdict) continue;
        this.store.saveVerdict(id, verdict);
        result.updated++;
      } catch (error) {
        if (!(error instanceof LeetCodeError) || error.kind !== "not_found") throw error;
      }
    }

    for (const slug of this.store.slugsWithoutProblem().slice(0, MAX_PROBLEMS)) {
      try {
        await this.open(slug);
      } catch (error) {
        if (!(error instanceof LeetCodeError) || !["not_found", "paid_only"].includes(error.kind)) throw error;
        this.store.markUnavailable(slug);
      }
    }
    result.waitingForDetails = this.store.slugsWithoutProblem().length;
    return result;
  }

  record(slug: string): ProblemRecord | null {
    const problem = this.store.problem(slug);
    if (!problem) return null;
    const attempts = this.store.attempts(slug);
    return { problem, attempts, review: reviewState(attempts, problem.difficulty, this.now()) };
  }

  overview(): Overview {
    const now = this.now();
    const bySlug = Map.groupBy(this.store.attempts(), (a) => a.slug);
    const all = this.store
      .problems()
      .map((problem) => {
        const attempts = bySlug.get(problem.slug) ?? [];
        return { problem, attempts, review: reviewState(attempts, problem.difficulty, now) };
      })
      .filter((r) => r.attempts.length > 0)
      .sort((a, b) => b.attempts.at(-1)!.submittedAt - a.attempts.at(-1)!.submittedAt);
    return {
      due: all
        .filter((r) => r.review.dueAt !== null && r.review.dueAt <= now)
        .sort((a, b) => a.review.dueAt! - b.review.dueAt!),
      all,
      skills: scoreSkills(
        all.map((r) => ({ difficulty: r.problem.difficulty, skills: r.problem.skills, review: r.review })),
      ),
    };
  }
}

/** Problem text is HTML from another site, so keep only the tags it needs. */
export function cleanHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ["p", "strong", "b", "em", "i", "u", "code", "pre", "sup", "sub", "ul", "ol", "li", "br", "span",
      "div", "img", "table", "thead", "tbody", "tr", "th", "td", "a"],
    allowedAttributes: { img: ["src", "alt", "width", "height"], a: ["href", "rel", "target"] },
    allowedSchemes: ["https"],
    allowProtocolRelative: false,
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noreferrer", target: "_blank" }) },
  });
}
