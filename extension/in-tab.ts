import { LeetCodeError } from "../src/lib/leetcode/error";

const SITE = "https://leetcode.com/*";
const TIMEOUT_MS = 25_000;

interface Reply {
  status: number;
  type: string;
  body: string;
}

/** The LeetCode tab to work through. One the user is looking at is the least likely to be asleep. */
export async function findTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ url: SITE });
  const rank = (t: chrome.tabs.Tab) => (t.discarded ? 4 : 0) + (t.frozen ? 2 : 0) + (t.active ? 0 : 1);
  return tabs.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** Runs inside the LeetCode page, so it can't use anything from this file. */
async function send(path: string, method: string, body: string | null, referrer: string): Promise<Reply> {
  const csrf = /(?:^|; )csrftoken=([^;]+)/.exec(document.cookie)?.[1];
  const res = await fetch(path, {
    method,
    body,
    referrer,
    // A redirect means a sign-in page.
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
    headers: { "content-type": "application/json", ...(csrf ? { "x-csrftoken": csrf } : {}) },
  });
  return { status: res.type === "opaqueredirect" ? 302 : res.status, type: res.headers.get("content-type") ?? "", body: await res.text() };
}

/** `fetch` for the LeetCode client. The request is made by the open tab, exactly as the site makes its own. */
export const fetchInTab: typeof fetch = async (input, init) => {
  const tab = await findTab();
  if (!tab?.id) throw new LeetCodeError("no_tab");
  // The browser unloaded it to save memory. It has to load again before it can do anything.
  if (tab.discarded) await reload(tab.id);

  const url = new URL(String(input));
  const args: Parameters<typeof send> = [url.pathname + url.search, init?.method ?? "GET", (init?.body as string | undefined) ?? null, init?.referrer ?? `${url.origin}/`];
  const answer = chrome.scripting.executeScript({ target: { tabId: tab.id }, func: send, args });
  const late = new Promise<never>((_, no) => setTimeout(() => no(new Error("The LeetCode tab didn't answer")), TIMEOUT_MS));
  const reply = (await Promise.race([answer, late]))[0]?.result;
  if (!reply) throw new Error("The request failed in the LeetCode tab");
  return new Response(reply.status === 302 ? null : reply.body, { status: reply.status, headers: { "content-type": reply.type } });
};

function reload(tabId: number): Promise<void> {
  return new Promise((done) => {
    const finish = () => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      done();
    };
    const onUpdated = (id: number, change: { status?: string }) => id === tabId && change.status === "complete" && finish();
    chrome.tabs.onUpdated.addListener(onUpdated);
    setTimeout(finish, 15_000);
    void chrome.tabs.reload(tabId);
  });
}
