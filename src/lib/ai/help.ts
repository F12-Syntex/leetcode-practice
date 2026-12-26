import type { Difficulty } from "../types";

export const HELP_KINDS = ["explain", "breakdown", "hint", "line", "cost", "review"] as const;
export type HelpKind = (typeof HELP_KINDS)[number];

/** Asking for these before solving means the solve wasn't unaided. */
export const COUNTS_AS_HELP: Record<HelpKind, boolean> = {
  explain: false,
  breakdown: true,
  hint: true,
  line: false,
  cost: false,
  review: false,
};

export interface CodeContext {
  title: string;
  difficulty: Difficulty;
  topic: string;
  /** The problem as plain text. */
  text: string;
  lang: string;
  code: string;
  /** What checking the code said, if it was checked. */
  verdict: string;
}

export interface HelpRequest extends CodeContext {
  kind: HelpKind;
  /** The line the cursor is on, for "line". */
  line: number;
}

/** Where a failed solution goes wrong, and one way to put it right. */
export interface Bug {
  line: number;
  question: string;
  fix: { from: number; to: number; code: string; why: string };
}
