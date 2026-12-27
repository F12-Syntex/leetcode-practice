export type LeetCodeErrorKind =
  | "no_extension"
  | "no_tab"
  | "signed_out"
  | "blocked"
  | "rate_limited"
  | "not_found"
  | "paid_only"
  | "unreachable"
  | "changed";

const MESSAGES: Record<LeetCodeErrorKind, string> = {
  no_extension: "The LeetCode extension isn't connected. Settings shows how to add it.",
  no_tab: "No LeetCode tab is open. Open leetcode.com in the browser with the extension, then try again.",
  signed_out: "LeetCode says you're signed out. Sign in on your LeetCode tab, then try again.",
  blocked: "LeetCode blocked this request. Look at your LeetCode tab: it may want to check that you're a person.",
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
