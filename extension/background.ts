import type { Action, LeetCode } from "../src/lib/leetcode/api";
import { LeetCodeClient } from "../src/lib/leetcode/client";
import { LeetCodeError } from "../src/lib/leetcode/error";
import { PORTS, type FromExtension, type Job, type ToExtension } from "../src/lib/leetcode/link";
import { fetchInTab, findTab } from "./in-tab";

/**
 * Connects the app to the LeetCode tab. The app's server can't call an extension, so this asks the
 * server for work and waits for the answer. The app can run in this browser or in its own window.
 */
const RETRY_MS = 3_000;
/** A little longer than the app's server keeps a question open. */
const PATIENCE_MS = 25_000;

const { version } = chrome.runtime.getManifest();
const leetcode: LeetCode = new LeetCodeClient({ fetch: fetchInTab });
const linked = new Set<number>();
const waiting = new Set<AbortController>();
let working = 0;

async function tell(port: number, message: FromExtension, signal?: AbortSignal): Promise<ToExtension> {
  const res = await fetch(`http://127.0.0.1:${port}/api/link`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(message),
    signal,
  });
  if (!res.ok) throw new Error(`The app answered ${res.status}`);
  return res.json();
}

async function work(port: number, { id, action, args }: Job) {
  working++;
  let done: FromExtension;
  try {
    const value = await (leetcode[action as Action] as (...a: unknown[]) => Promise<unknown>).apply(leetcode, args);
    done = { type: "done", id, value };
  } catch (error) {
    if (!(error instanceof LeetCodeError)) console.error(error);
    done = { type: "done", id, error: error instanceof LeetCodeError ? error.kind : "changed" };
  }
  await tell(port, done).catch(console.error);
  working--;
}

/** Keeps one question open with the app for as long as it is running or a LeetCode tab is open. */
async function link(port: number) {
  if (linked.has(port)) return;
  linked.add(port);
  for (;;) {
    const tab = (await findTab()) !== null;
    const control = new AbortController();
    const timer = setTimeout(() => control.abort(), PATIENCE_MS);
    waiting.add(control);
    try {
      const { job, latest } = await tell(port, { type: "ready", version, tab }, control.signal);
      if (job) void work(port, job);
      else if (latest && latest !== version && !working) await update(latest);
    } catch {
      // Aborted because a tab opened or closed: say so straight away. Otherwise the app isn't running.
      if (!control.signal.aborted) {
        if (!tab) break;
        await new Promise((r) => setTimeout(r, RETRY_MS));
      }
    } finally {
      clearTimeout(timer);
      waiting.delete(control);
    }
  }
  linked.delete(port);
}

/** The app was updated on this computer, and this extension's files with it. Tried once per version. */
async function update(latest: string) {
  const { tried } = await chrome.storage.local.get("tried");
  if (tried === latest) return;
  await chrome.storage.local.set({ tried: latest });
  chrome.runtime.reload();
}

const start = () => PORTS.forEach((port) => void link(port));

/** Tells the app at once when the first LeetCode tab opens or the last one closes. */
let hadTab: boolean | null = null;
async function onTabs() {
  const has = (await findTab()) !== null;
  if (has !== hadTab) waiting.forEach((c) => c.abort());
  hadTab = has;
  start();
}

chrome.tabs.onUpdated.addListener((_, change) => void ((change.url || change.status === "complete") && onTabs()));
chrome.tabs.onRemoved.addListener(() => void onTabs());
// The browser stops this script when it is idle. The alarm starts it again to look for the app.
chrome.runtime.onInstalled.addListener(() => void chrome.alarms.create("link", { periodInMinutes: 0.5 }));
chrome.runtime.onStartup.addListener(() => void chrome.alarms.create("link", { periodInMinutes: 0.5 }));
chrome.alarms.onAlarm.addListener(start);
void onTabs();
