import type { LeetCodeClient } from "./client";

/** The calls the browser makes. The client answers them on the server, `remote.ts` passes them on. */
export type LeetCode = Pick<
  LeetCodeClient,
  "problem" | "search" | "run" | "submit" | "judge" | "verdict" | "submissions" | "progress" | "username"
>;
export type Action = keyof LeetCode;
