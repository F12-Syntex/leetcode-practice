import type { Difficulty } from "../types";

export const HELP_KINDS = ["explain", "breakdown", "hint", "line", "cost", "review", "trace", "simpler", "note"] as const;
export type HelpKind = (typeof HELP_KINDS)[number];

/** Asking for these before solving means the solve wasn't unaided. */
export const COUNTS_AS_HELP: Record<HelpKind, boolean> = {
  explain: false,
  breakdown: true,
  hint: true,
  line: false,
  cost: false,
  review: false,
  trace: true,
  simpler: false,
  note: false,
};

/** Asked for and shown as small steps. */
export const STEPPED: Record<HelpKind, boolean> = {
  explain: true,
  breakdown: true,
  hint: false,
  line: false,
  cost: false,
  review: true,
  trace: true,
  simpler: false,
  note: false,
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
  /** What came before: the hints already given, the step to say again, the tries that failed, or the mistake that was found. */
  about: string;
}

/** Where a failed solution goes wrong, and one way to put it right. */
export interface Bug {
  line: number;
  question: string;
  fix: { from: number; to: number; code: string; why: string };
}
