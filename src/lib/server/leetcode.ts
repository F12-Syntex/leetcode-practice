import "server-only";
import { LeetCodeClient } from "../leetcode/client";

// Kept on globalThis so that a hot reload in development keeps the queue that spaces out requests.
const cache = globalThis as typeof globalThis & { leetcodeClient?: LeetCodeClient };

export const isConnected = () => Boolean(process.env.LEETCODE_SESSION && process.env.LEETCODE_CSRF);

export function leetcode(): LeetCodeClient {
  const { LEETCODE_SESSION: session, LEETCODE_CSRF: csrf } = process.env;
  return (cache.leetcodeClient ??= new LeetCodeClient({ credentials: session && csrf ? { session, csrf } : null }));
}
