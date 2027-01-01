import VIDEOS from "./neetcode.json";
import type { Problem } from "./types";

export interface Video {
  /** False when NeetCode hasn't made one, and the address is a search instead. */
  found: boolean;
  url: string;
}

/** NeetCode's video about a problem. `neetcode.json` holds YouTube ids by problem number. */
export function neetcodeVideo({ number, title }: Pick<Problem, "number" | "title">): Video {
  const id = (VIDEOS as Record<string, string>)[number];
  if (id) return { found: true, url: `https://www.youtube.com/watch?v=${id}` };
  return { found: false, url: `https://www.youtube.com/results?${new URLSearchParams({ search_query: `LeetCode ${number} ${title}`.replace(/\s+/g, " ") })}` };
}
