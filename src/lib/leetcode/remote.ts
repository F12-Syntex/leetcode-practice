import type { Action, LeetCode } from "./api";
import { isLeetCodeErrorKind, LeetCodeError } from "./error";

async function call<A extends Action>(action: A, args: Parameters<LeetCode[A]>): Promise<never> {
  let res: Response;
  try {
    res = await fetch(`/api/leetcode/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(args),
    });
  } catch (cause) {
    throw new LeetCodeError("unreachable", { cause });
  }
  const body = await res.json().catch(() => null);
  if (res.ok) return body.value as never;
  throw new LeetCodeError(isLeetCodeErrorKind(body?.kind) ? body.kind : "changed");
}

/** LeetCode, by way of this app's own server. */
export const remote: LeetCode = {
  problem: (...a) => call("problem", a),
  search: (...a) => call("search", a),
  run: (...a) => call("run", a),
  submit: (...a) => call("submit", a),
  judge: (...a) => call("judge", a),
  verdict: (...a) => call("verdict", a),
  submissions: (...a) => call("submissions", a),
  progress: (...a) => call("progress", a),
  username: (...a) => call("username", a),
};
