import type { Attempt } from "./types";

/**
 * A note with a new written part in it. The part written last time is replaced as long as nobody
 * changed it. Null means the note should stay as it is, because the written part was edited or taken out.
 */
export function mergeNote(body: string, last: string | undefined, next: string): string | null {
  const own = body.trimEnd();
  if (!own) return next;
  if (last && own.endsWith(last)) return own.slice(0, -last.length) + next;
  return last ? null : `${own}\n\n${next}`;
}

const MOST_TRIES = 3;
const MOST_CODE = 2_000;

/** The latest tries that failed, so a note can warn about what went wrong. */
export function failedTries(attempts: Attempt[]): string {
  return attempts
    .filter((a) => a.status === "failed")
    .sort((a, b) => a.submittedAt - b.submittedAt)
    .slice(-MOST_TRIES)
    .map((a) => `${a.verdict || "Failed"}${a.detail ? `\n${a.detail.slice(0, 500)}` : ""}\n${a.code.slice(0, MOST_CODE)}`)
    .join("\n\n");
}
