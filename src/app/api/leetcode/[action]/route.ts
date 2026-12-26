import type { Action, LeetCode } from "@/lib/leetcode/api";
import { LeetCodeError } from "@/lib/leetcode/error";
import { leetcode } from "@/lib/server/leetcode";
import { isFromThisApp } from "@/lib/server/same-origin";

const text = (v: unknown, max = 200): v is string => typeof v === "string" && v.length > 0 && v.length <= max;
const MAX_CODE = 100_000;

const isCode = (v: unknown) => {
  const c = v as Record<string, unknown> | null;
  return typeof c === "object" && c !== null && text(c.slug) && text(c.questionId) && text(c.lang) && text(c.code, MAX_CODE);
};

/** What each call takes. Anything else is turned away before it reaches LeetCode. */
const ACCEPTS: Record<Action, (args: unknown[]) => boolean> = {
  problem: ([slug]) => text(slug),
  search: ([query]) => text(query),
  run: ([input]) => isCode(input) && text((input as { tests: unknown }).tests, MAX_CODE),
  submit: ([input]) => isCode(input),
  judge: ([id]) => text(id) && /^\d+$/.test(id),
  verdict: ([id]) => text(id) && /^\d+$/.test(id),
  submissions: ([offset]) => Number.isInteger(offset) && (offset as number) >= 0,
  username: (args) => args.length === 0,
};

/** Passes one call from the browser on to LeetCode, which doesn't accept calls from other sites. */
export async function POST(request: Request, { params }: RouteContext<"/api/leetcode/[action]">) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const { action } = await params;
  const args = await request.json().catch(() => null);
  if (!Object.hasOwn(ACCEPTS, action) || !Array.isArray(args) || args.length > 1 || !ACCEPTS[action as Action](args)) {
    return Response.json({ error: "That request wasn't understood." }, { status: 400 });
  }
  try {
    const api: LeetCode = leetcode();
    const value = await (api[action as Action] as (...a: unknown[]) => Promise<unknown>).apply(api, args);
    return Response.json({ value }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    if (!(error instanceof LeetCodeError)) throw error;
    return Response.json({ kind: error.kind }, { status: 502 });
  }
}
