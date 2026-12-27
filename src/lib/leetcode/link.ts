import type { Action } from "./api";
import type { LeetCodeErrorKind } from "./error";

/** Where the extension looks for the app: `npm run dev` or `npm start`, and the desktop app. */
export const PORTS = [3000, 47321];

/** Follows from the `key` in extension/manifest.json, so it is the same on every computer. */
export const EXTENSION_ORIGIN = "chrome-extension://eakicbglneheagkaopianonajdkjpokg";

export interface Job {
  id: string;
  action: Action;
  args: unknown[];
}

/** What the extension sends to the app's server. */
export type FromExtension =
  /** Waits for a job. `tab` says whether a LeetCode tab is open. */
  | { type: "ready"; version: string; tab: boolean }
  | { type: "done"; id: string; value?: unknown; error?: LeetCodeErrorKind };

export interface ToExtension {
  job?: Job;
  /** The version of the extension that came with the app. */
  latest?: string;
}

/** Missing: no extension has asked for work lately. Closed: it has no LeetCode tab to work through. */
export type LinkState = "missing" | "closed" | "ready";
