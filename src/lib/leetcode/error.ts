export type LeetCodeErrorKind =
  | "signed_out"
  | "blocked"
  | "rate_limited"
  | "not_found"
  | "paid_only"
  | "unreachable"
  | "changed";

const MESSAGES: Record<LeetCodeErrorKind, string> = {
  signed_out: "LeetCode says you're signed out. Copy a fresh session from your browser into .env.local, then restart the app.",
  blocked: "LeetCode blocked this request. Submit on leetcode.com, then sync to bring the try back.",
  rate_limited: "LeetCode asked us to slow down. Wait a minute, then try again.",
  not_found: "LeetCode has no problem at that address.",
  paid_only: "This problem needs LeetCode Premium.",
  unreachable: "Couldn't reach LeetCode. Check your connection, then try again.",
  changed: "LeetCode replied with something this app doesn't recognise. It may have changed how it works.",
};

export const isLeetCodeErrorKind = (v: unknown): v is LeetCodeErrorKind => typeof v === "string" && v in MESSAGES;

export class LeetCodeError extends Error {
  constructor(
    readonly kind: LeetCodeErrorKind,
    options?: ErrorOptions,
  ) {
    super(MESSAGES[kind], options);
    this.name = "LeetCodeError";
  }
}
