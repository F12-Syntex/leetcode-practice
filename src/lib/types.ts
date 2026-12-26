export type Difficulty = "Easy" | "Medium" | "Hard";

export type AttemptStatus =
  /** Saved here, and LeetCode has not confirmed that it received it. */
  | "not_sent"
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

export interface Problem {
  slug: string;
  /** The number people know the problem by, such as 875. */
  number: string;
  /** LeetCode's internal id, which submitting needs. It can differ from `number`. */
  questionId: string;
  title: string;
  difficulty: Difficulty;
  skills: Skill[];
  /** Sanitised HTML. */
  content: string;
  snippets: Snippet[];
  exampleTests: string;
  fetchedAt: number;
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
  /** LeetCode's own words, such as "Wrong Answer", or why it was not sent. */
  verdict: string;
  detail: string;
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
