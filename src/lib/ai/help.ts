import type { Difficulty } from "../types";

/** What the AI can be asked for. Each answer is described in `teach/` and in `coach.ts`, except the note, which is plain text. */
export const HELP_KINDS = ["play", "meet", "think", "make", "check", "read", "why", "draw", "speed", "note", "how", "review", "simpler", "explain", "simplify", "ask"] as const;
export type HelpKind = (typeof HELP_KINDS)[number];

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
  /** What else it needs to know: the starting code, the examples, the parts of the lesson, what the code did when it ran, which lines to read, the tries that failed, the question, or another solution of theirs. */
  about: string;
  /** What was wrong with its last answer, when it has to do it again. */
  redo: string;
}
