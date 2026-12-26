import type { Difficulty, ProblemSummary, Skill, Snippet } from "../types";

const BASE = "https://leetcode.com";

export type LeetCodeErrorKind =
  | "signed_out"
  | "blocked"
  | "rate_limited"
  | "not_found"
  | "paid_only"
  | "unreachable"
  | "changed";

const MESSAGES: Record<LeetCodeErrorKind, string> = {
  signed_out: "LeetCode says you're signed out. Copy a fresh session from your browser into .env.local.",
  blocked: "LeetCode blocked this request. Submit on leetcode.com, then sync to bring the attempt back.",
  rate_limited: "LeetCode asked us to slow down. Wait a minute, then try again.",
  not_found: "LeetCode has no problem at that address.",
  paid_only: "This problem needs LeetCode Premium.",
  unreachable: "Couldn't reach LeetCode. Check your connection, then try again.",
  changed: "LeetCode replied with something this app doesn't recognise. It may have changed how it works.",
};

export class LeetCodeError extends Error {
  constructor(
    readonly kind: LeetCodeErrorKind,
    options?: ErrorOptions,
  ) {
    super(MESSAGES[kind], options);
    this.name = "LeetCodeError";
  }
}

export interface Credentials {
  session: string;
  csrf: string;
}

export interface FetchedProblem {
  slug: string;
  number: string;
  questionId: string;
  title: string;
  difficulty: Difficulty;
  skills: Skill[];
  /** Raw HTML from LeetCode. Sanitise it before it is stored or shown. */
  content: string;
  snippets: Snippet[];
  exampleTests: string;
}

export interface Verdict {
  accepted: boolean;
  verdict: string;
  detail: string;
  runtime: string;
  memory: string;
  passed: number | null;
  total: number | null;
}

export interface RunResult {
  passed: boolean;
  verdict: string;
  detail: string;
  answers: string[];
  expected: string[];
}

export interface PastSubmission {
  leetcodeId: string;
  slug: string;
  lang: string;
  code: string;
  submittedAt: number;
  verdict: string;
  runtime: string;
  memory: string;
}

export interface CodeInput {
  slug: string;
  questionId: string;
  lang: string;
  code: string;
}

type Json = Record<string, unknown>;

interface Options {
  credentials: Credentials | null;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  /** Shortest gap between two requests, so the app never hurries LeetCode. */
  gapMs?: number;
}

const PROBLEM = `query ($titleSlug: String!) {
  question(titleSlug: $titleSlug) {
    questionId questionFrontendId title titleSlug content isPaidOnly difficulty exampleTestcases
    topicTags { name slug }
    codeSnippets { lang langSlug code }
  }
}`;

const SEARCH = `query ($categorySlug: String, $limit: Int, $skip: Int, $filters: QuestionListFilterInput) {
  problemsetQuestionList: questionList(categorySlug: $categorySlug, limit: $limit, skip: $skip, filters: $filters) {
    total: totalNum
    questions: data { questionFrontendId title titleSlug difficulty isPaidOnly topicTags { name slug } }
  }
}`;

const WHO = `query { userStatus { username isSignedIn } }`;

const text = (v: unknown) => (typeof v === "string" ? v : "");
const count = (v: unknown) => (typeof v === "number" ? v : null);
const list = (v: unknown): Json[] => (Array.isArray(v) ? v : []);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : []);
const skills = (v: unknown): Skill[] => list(v).map((t) => ({ slug: text(t.slug), name: text(t.name) }));

function difficulty(v: unknown): Difficulty {
  if (v === "Easy" || v === "Medium" || v === "Hard") return v;
  throw new LeetCodeError("changed");
}

/**
 * Talks to leetcode.com as the signed-in user.
 *
 * There is no official API. Every call here follows from something the user did:
 * opening a problem, searching, running, submitting or syncing. Nothing crawls,
 * and nothing tries to get past a block.
 */
export class LeetCodeClient {
  private readonly fetch: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly gapMs: number;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly options: Options) {
    this.fetch = options.fetch ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.gapMs = options.gapMs ?? 1000;
  }

  async username(): Promise<string | null> {
    const status = (await this.graphql(WHO, {})).userStatus as Json | null;
    return status?.isSignedIn ? text(status.username) : null;
  }

  async problem(slug: string): Promise<FetchedProblem> {
    const q = (await this.graphql(PROBLEM, { titleSlug: slug })).question as Json | null;
    if (!q) throw new LeetCodeError("not_found");
    if (!q.content) throw new LeetCodeError(q.isPaidOnly ? "paid_only" : "changed");
    return {
      slug: text(q.titleSlug),
      number: text(q.questionFrontendId),
      questionId: text(q.questionId),
      title: text(q.title),
      difficulty: difficulty(q.difficulty),
      skills: skills(q.topicTags),
      content: text(q.content),
      snippets: list(q.codeSnippets).map((s) => ({
        lang: text(s.lang),
        langSlug: text(s.langSlug),
        code: text(s.code),
      })),
      exampleTests: text(q.exampleTestcases),
    };
  }

  async search(
    query: string,
    filter: { skill?: string; difficulty?: Difficulty; skip?: number } = {},
  ): Promise<{ total: number; problems: ProblemSummary[] }> {
    const data = await this.graphql(SEARCH, {
      categorySlug: "",
      limit: 20,
      skip: filter.skip ?? 0,
      filters: {
        ...(query ? { searchKeywords: query } : {}),
        ...(filter.skill ? { tags: [filter.skill] } : {}),
        ...(filter.difficulty ? { difficulty: filter.difficulty.toUpperCase() } : {}),
      },
    });
    const page = data.problemsetQuestionList as Json | null;
    if (!page) throw new LeetCodeError("changed");
    return {
      total: count(page.total) ?? 0,
      problems: list(page.questions).map((q) => ({
        slug: text(q.titleSlug),
        number: text(q.questionFrontendId),
        title: text(q.title),
        difficulty: difficulty(q.difficulty),
        skills: skills(q.topicTags),
        paidOnly: q.isPaidOnly === true,
      })),
    };
  }

  /** Runs code against test input without making a submission. */
  async run(input: CodeInput & { tests: string }): Promise<RunResult> {
    this.requireSession();
    const started = await this.post(`/problems/${encodeURIComponent(input.slug)}/interpret_solution/`, input.slug, {
      lang: input.lang,
      question_id: input.questionId,
      typed_code: input.code,
      data_input: input.tests,
    });
    if (!started.interpret_id) throw new LeetCodeError("changed");
    const r = await this.verdictFor(String(started.interpret_id));
    // A run can finish cleanly with the wrong answer, so status_msg alone isn't enough.
    return {
      passed: r.run_success === true && r.correct_answer === true,
      verdict: r.run_success === true && r.correct_answer !== true ? "Wrong Answer" : text(r.status_msg),
      detail: errorDetail(r),
      answers: strings(r.code_answer),
      expected: strings(r.expected_code_answer),
    };
  }

  /** Makes a real submission and returns its id. The verdict comes from `judge`. */
  async submit(input: CodeInput): Promise<string> {
    this.requireSession();
    const sent = await this.post(`/problems/${encodeURIComponent(input.slug)}/submit/`, input.slug, {
      lang: input.lang,
      question_id: input.questionId,
      typed_code: input.code,
    });
    if (!sent.submission_id) throw new LeetCodeError("changed");
    return String(sent.submission_id);
  }

  async judge(submissionId: string): Promise<Verdict> {
    return toVerdict(await this.verdictFor(submissionId));
  }

  /** Asks once, without waiting. Null while LeetCode is still judging. */
  async verdict(submissionId: string): Promise<Verdict | null> {
    const r = await this.check(submissionId);
    return r.state === "SUCCESS" ? toVerdict(r) : null;
  }

  /** One page of the user's own submissions, newest first. */
  async submissions(offset: number): Promise<{ items: PastSubmission[]; more: boolean }> {
    this.requireSession();
    const page = await this.request(`/api/submissions/?offset=${offset}&limit=20`);
    if (!Array.isArray(page.submissions_dump)) throw new LeetCodeError("changed");
    return {
      items: list(page.submissions_dump).map((s) => ({
        leetcodeId: String(s.id),
        slug: text(s.title_slug),
        lang: text(s.lang),
        code: text(s.code),
        submittedAt: Number(s.timestamp) * 1000,
        verdict: text(s.status_display),
        runtime: text(s.runtime),
        memory: text(s.memory),
      })),
      more: page.has_next === true,
    };
  }

  private requireSession() {
    if (!this.options.credentials) throw new LeetCodeError("signed_out");
  }

  private check(id: string): Promise<Json> {
    return this.request(`/submissions/detail/${encodeURIComponent(id)}/check/`);
  }

  private async verdictFor(id: string): Promise<Json> {
    for (let i = 0; i < 30; i++) {
      const r = await this.check(id);
      if (r.state === "SUCCESS") return r;
      await this.sleep(Math.min(1000 + i * 250, 4000));
    }
    throw new LeetCodeError("unreachable");
  }

  private async graphql(query: string, variables: Json): Promise<Json> {
    const body = await this.request("/graphql/", { method: "POST", body: JSON.stringify({ query, variables }) });
    if (!body.data || body.errors) throw new LeetCodeError("changed", { cause: body.errors });
    return body.data as Json;
  }

  private post(path: string, slug: string, body: Json): Promise<Json> {
    return this.request(path, {
      method: "POST",
      body: JSON.stringify(body),
      referer: `${BASE}/problems/${encodeURIComponent(slug)}/`,
    });
  }

  /** One request at a time, with a gap after each. */
  private request(path: string, init: { method?: string; body?: string; referer?: string } = {}): Promise<Json> {
    const result = this.queue.then(() => this.send(path, init));
    this.queue = result.catch(() => undefined).then(() => this.sleep(this.gapMs));
    return result;
  }

  private async send(path: string, init: { method?: string; body?: string; referer?: string }): Promise<Json> {
    const c = this.options.credentials;
    let res: Response;
    try {
      res = await this.fetch(BASE + path, {
        method: init.method ?? "GET",
        body: init.body,
        // A redirect means a login page, and following it would send the session elsewhere.
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
        headers: {
          "content-type": "application/json",
          origin: BASE,
          referer: init.referer ?? `${BASE}/`,
          ...(c ? { cookie: `LEETCODE_SESSION=${c.session}; csrftoken=${c.csrf}`, "x-csrftoken": c.csrf } : {}),
        },
      });
    } catch (cause) {
      throw new LeetCodeError("unreachable", { cause });
    }
    if (res.status === 429) throw new LeetCodeError("rate_limited");
    if (res.status === 401 || (res.status >= 300 && res.status < 400)) throw new LeetCodeError("signed_out");
    const isJson = res.headers.get("content-type")?.includes("json") ?? false;
    // LeetCode's own refusals are JSON. A web page instead means its bot protection stepped in.
    if (res.status === 403) throw new LeetCodeError(isJson ? "signed_out" : "blocked");
    if (res.status === 404) throw new LeetCodeError("not_found");
    if (res.status >= 500) throw new LeetCodeError("unreachable");
    if (!res.ok || !isJson) throw new LeetCodeError("changed");
    try {
      return (await res.json()) as Json;
    } catch (cause) {
      throw new LeetCodeError("changed", { cause });
    }
  }
}

function toVerdict(r: Json): Verdict {
  return {
    accepted: r.status_msg === "Accepted",
    verdict: text(r.status_msg),
    detail: errorDetail(r),
    runtime: text(r.status_runtime),
    memory: text(r.status_memory),
    passed: count(r.total_correct),
    total: count(r.total_testcases),
  };
}

function errorDetail(r: Json): string {
  const error = text(r.full_compile_error) || text(r.compile_error) || text(r.full_runtime_error) || text(r.runtime_error);
  if (error) return error;
  if (r.status_msg === "Wrong Answer" && r.last_testcase) {
    return `Input:\n${text(r.last_testcase)}\n\nYour answer:\n${text(r.code_output)}\n\nExpected:\n${text(r.expected_output)}`;
  }
  return "";
}
