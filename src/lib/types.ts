export type Difficulty = "Easy" | "Medium" | "Hard";

export type AttemptStatus =
  /** Saved, but nothing has checked it yet. */
  | "unchecked"
  /** LeetCode has it but the verdict has not come back yet. */
  | "judging"
  | "accepted"
  | "failed";

export interface Skill {
  slug: string;
  name: string;
}

export interface Snippet {
  lang: string;
  langSlug: string;
  code: string;
}

/** What LeetCode calls, so that JavaScript can be run in the browser. */
export interface Signature {
  name: string;
  params: { name: string; type: string }[];
  returns: string;
  /** The problem asks for a class, tested by a list of method calls. */
  isClass: boolean;
}

export interface Case {
  /** One JSON value per line, in the order of the parameters. */
  input: string;
  /** Null when the example's answer could not be read from the text. */
  expected: string | null;
}

export interface Problem {
  slug: string;
  /** The number people know the problem by, such as 875. */
  number: string;
  /** LeetCode's internal id, which submitting needs. Empty for a built-in copy. */
  questionId: string;
  title: string;
  difficulty: Difficulty;
  skills: Skill[];
  /** HTML from LeetCode. Always show it through ProblemText, which cleans it. */
  content: string;
  snippets: Snippet[];
  signature: Signature | null;
  cases: Case[];
  /** The answers can come in any order. */
  anyOrder: boolean;
  /** An outline has only the name, level and topics. The text is fetched when the problem is opened. */
  source: "leetcode" | "builtin" | "outline";
  fetchedAt: number;
}

/** A problem from LeetCode's progress page: one the user has submitted to at least once. */
export interface StartedProblem {
  slug: string;
  number: string;
  title: string;
  difficulty: Difficulty;
  skills: Skill[];
  submissions: number;
}

export interface ProblemSummary {
  slug: string;
  number: string;
  title: string;
  difficulty: Difficulty;
  skills: Skill[];
  paidOnly: boolean;
}

export interface Attempt {
  id: number;
  slug: string;
  leetcodeId: string | null;
  status: AttemptStatus;
  /** Who gave the verdict. The examples are only a first check. */
  checkedBy: "leetcode" | "examples" | null;
  /** Such as "Wrong Answer". */
  verdict: string;
  detail: string;
  /** Why LeetCode doesn't have it. Empty once it does. */
  unsent: string;
  lang: string;
  code: string;
  submittedAt: number;
  /** Active time in seconds. Null for attempts made on LeetCode itself. */
  durationS: number | null;
  usedHelp: boolean;
  runtime: string;
  memory: string;
  passed: number | null;
  total: number | null;
}

export interface CaseResult {
  got: string;
  expected: string | null;
  /** Null when there is no known answer to compare with. */
  ok: boolean | null;
  printed: string;
}

export interface RunResult {
  ok: boolean;
  /** A crash, a syntax error or a time-out. */
  error: string | null;
  /** The line the error came from, when it is known. */
  line: number | null;
  cases: CaseResult[];
}
