import type { Attempt } from "@/lib/types";

export const NOW = Date.UTC(2026, 11, 26, 9);
export const DAY = 86_400_000;

let id = 0;
export function attempt(daysAgo: number, over: Partial<Attempt> = {}): Attempt {
  id++;
  return {
    id, slug: "koko", leetcodeId: String(id), status: "accepted", checkedBy: "leetcode", verdict: "", detail: "", unsent: "", lang: "python3", code: "",
    submittedAt: NOW - daysAgo * DAY, durationS: 20 * 60, usedHelp: false, runtime: "", memory: "",
    passed: null, total: null, ...over,
  };
}
