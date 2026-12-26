import "server-only";
import { join } from "node:path";
import { LeetCodeClient } from "./leetcode/client";
import { Practice } from "./practice";
import { Store } from "./store";

interface App {
  store: Store;
  practice: Practice;
}

// Kept on globalThis so that a hot reload in development reuses the open database.
const cache = globalThis as typeof globalThis & { practiceApp?: App };

export function app(): App {
  if (!cache.practiceApp) {
    const store = new Store(process.env.PRACTICE_DB ?? join(process.cwd(), "data", "practice.db"));
    const { LEETCODE_SESSION: session, LEETCODE_CSRF: csrf } = process.env;
    const leetcode = new LeetCodeClient({ credentials: session && csrf ? { session, csrf } : null });
    cache.practiceApp = { store, practice: new Practice(store, leetcode) };
  }
  return cache.practiceApp;
}
