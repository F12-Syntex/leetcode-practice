import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { LeetCodeClient } from "@/lib/leetcode/client";
import { Practice } from "@/lib/practice";
import { PracticeDb } from "@/lib/db";
import { Store } from "@/lib/store";
import { NOW } from "./helpers";

/** A stand-in for leetcode.com that answers the way the real endpoints are documented to. */
class FakeLeetCode {
  history: Record<string, unknown>[] = [];
  requests: { path: string; init: RequestInit }[] = [];
  override: ((path: string) => Response | Error | undefined) | null = null;
  verdict: Record<string, unknown> = { state: "SUCCESS", status_msg: "Accepted", total_correct: 5, total_testcases: 5 };

  fetch = (async (url: string, init: RequestInit) => {
    const { pathname: path, searchParams } = new URL(url);
    this.requests.push({ path, init });
    const forced = this.override?.(path);
    if (forced instanceof Error) throw forced;
    if (forced) return forced;
    if (path === "/graphql/") {
      const { titleSlug } = JSON.parse(String(init.body)).variables;
      return Response.json({ data: { question: { questionId: "907", questionFrontendId: "875", title: titleSlug,
        titleSlug, content: "<p>Hi</p>", difficulty: "Medium", topicTags: [{ name: "Binary Search", slug: "binary-search" }],
        codeSnippets: [], exampleTestcases: "" } } });
    }
    if (path.endsWith("/submit/")) return Response.json({ submission_id: 42 });
    if (path.endsWith("/check/")) return Response.json(this.verdict);
    if (path === "/api/submissions/") {
      const from = Number(searchParams.get("offset"));
      return Response.json({ submissions_dump: this.history.slice(from, from + 20), has_next: from + 20 < this.history.length });
    }
    return new Response("", { status: 404 });
  }) as typeof fetch;

  add(id: number, over: Record<string, unknown> = {}) {
    this.history.unshift({ id, title_slug: "koko", lang: "python3", code: `code ${id}`, timestamp: NOW / 1000 - 1e6 + id,
      status_display: "Accepted", runtime: "1 ms", memory: "1 MB", ...over });
  }
}

let remote: FakeLeetCode;
let store: Store;
let practice: Practice;
let databases = 0;
const work = { slug: "koko", lang: "python3", code: "return 1", durationS: 600, usedHelp: false };

beforeEach(() => {
  remote = new FakeLeetCode();
  store = new Store(new PracticeDb(`test-${++databases}`));
  const client = new LeetCodeClient({ credentials: { session: "s", csrf: "c" }, fetch: remote.fetch, sleep: async () => {} });
  practice = new Practice(store, client, () => NOW);
});

describe("submit", () => {
  it("submits with the internal id and saves the verdict", async () => {
    const a = await practice.submit(work, null, true);
    expect(a).toMatchObject({ status: "accepted", leetcodeId: "42", durationS: 600, passed: 5 });
    const sent = remote.requests.find((r) => r.path === "/problems/koko/submit/")!;
    expect(JSON.parse(String(sent.init.body))).toEqual({ lang: "python3", question_id: "907", typed_code: "return 1" });
    expect(sent.init.headers).toMatchObject({ cookie: "LEETCODE_SESSION=s; csrftoken=c", "x-csrftoken": "c" });
  });

  it.each([
    ["blocked", () => new Response("<html>", { status: 403, headers: { "content-type": "text/html" } }), /blocked/],
    ["signed out", () => Response.json({}, { status: 403 }), /signed out/],
    ["offline", () => new Error("offline"), /reach LeetCode/],
  ])("keeps the attempt when %s", async (_name, answer, reason) => {
    remote.override = (p) => (p.endsWith("/submit/") ? answer() : undefined);
    const a = await practice.submit(work, null, true);
    expect(a.status).toBe("unchecked");
    expect(a.unsent).toMatch(reason);
    expect(await store.attempts("koko")).toHaveLength(1);
  });

  it("collects a verdict that didn't arrive on the next sync, keeping the time taken", async () => {
    remote.override = (p) => (p.endsWith("/check/") ? new Error("offline") : undefined);
    expect((await practice.submit(work, null, true)).status).toBe("judging");
    remote.add(42, { status_display: "Wrong Answer" });
    expect(await practice.sync()).toMatchObject({ added: 0, updated: 1 });
    expect(await store.attempts("koko")).toMatchObject([{ status: "failed", durationS: 600, leetcodeId: "42" }]);
  });

  it("matches a submission LeetCode received although its reply was lost", async () => {
    remote.override = (p) => (p.endsWith("/submit/") ? new Error("reset") : undefined);
    await practice.submit(work, null, true);
    remote.add(77, { code: "return 1", timestamp: NOW / 1000 + 3 });
    await practice.sync();
    expect(await store.attempts("koko")).toMatchObject([{ leetcodeId: "77", status: "accepted", durationS: 600 }]);
  });
});

describe("sync", () => {
  const ids = async () => (await store.attempts()).map((a) => Number(a.leetcodeId)).sort((a, b) => a - b);
  const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

  it("brings in long history over several syncs without gaps or repeats", async () => {
    for (const id of upTo(450)) remote.add(id);
    expect(await practice.sync()).toMatchObject({ added: 200, more: true });
    for (let id = 451; id <= 480; id++) remote.add(id);
    expect(await practice.sync()).toMatchObject({ added: 230, more: true });
    expect(await practice.sync()).toMatchObject({ added: 50, more: false });
    expect(await ids()).toEqual(upTo(480));
    const before = remote.requests.length;
    expect(await practice.sync()).toMatchObject({ added: 0, more: false });
    expect(remote.requests.length - before).toBe(1);
  }, 30_000);

  it("leaves no gap when a sync is interrupted", async () => {
    for (const id of upTo(30)) remote.add(id);
    await practice.sync();
    for (let id = 31; id <= 90; id++) remote.add(id);
    let pages = 0;
    remote.override = (p) => (p === "/api/submissions/" && ++pages === 2 ? new Error("offline") : undefined);
    await expect(practice.sync()).rejects.toThrow(/reach LeetCode/);
    remote.override = null;
    await practice.sync();
    expect(await ids()).toEqual(upTo(90));
  });

  it("collects a late verdict for a submission that is no longer on the first page", async () => {
    remote.add(1, { status_display: "Pending" });
    for (let id = 2; id <= 25; id++) remote.add(id);
    remote.verdict = { state: "PENDING" };
    await practice.sync();
    const oldest = async () => (await store.attempts()).find((a) => a.leetcodeId === "1");
    expect(await oldest()).toMatchObject({ status: "judging" });

    remote.verdict = { state: "SUCCESS", status_msg: "Accepted" };
    expect(await practice.sync()).toMatchObject({ added: 0, updated: 1 });
    expect(await oldest()).toMatchObject({ status: "accepted" });
  });

  it("carries on when LeetCode no longer has a submission it was judging", async () => {
    remote.add(1, { status_display: "Pending" });
    remote.override = (p) => (p.endsWith("/check/") ? new Response("", { status: 404 }) : undefined);
    expect(await practice.sync()).toMatchObject({ added: 1, waitingForDetails: 0 });
  });

  it("isn't fooled by app submissions sitting on top of ones made on the website", async () => {
    remote.add(1);
    await practice.sync();
    remote.add(2);
    await practice.submit(work, null, true);
    remote.add(42, { code: "return 1" });
    await practice.sync();
    expect(await ids()).toEqual([1, 2, 42]);
  });

  it("fetches only a few missing problems at a time", async () => {
    for (const id of upTo(15)) remote.add(id, { title_slug: `p${id}` });
    expect((await practice.sync()).waitingForDetails).toBe(5);
    expect((await practice.sync()).waitingForDetails).toBe(0);
  });

  it("doesn't get stuck on premium problems", async () => {
    remote.add(1);
    remote.override = (p) =>
      p === "/graphql/" ? Response.json({ data: { question: { content: null, isPaidOnly: true } } }) : undefined;
    expect((await practice.sync()).waitingForDetails).toBe(0);
  });
});

it("opens a problem from the saved copy after the first time", async () => {
  await practice.open("koko");
  await practice.open("koko");
  expect(remote.requests).toHaveLength(1);
});

const examples = (ok: boolean) => ({ ok, error: null, line: null, cases: [{ got: "1", expected: ok ? "1" : "2", ok, printed: "" }] });

it("keeps the result of the examples when LeetCode isn't connected, and sends it later", async () => {
  const a = await practice.submit(work, examples(false), false);
  expect(remote.requests).toHaveLength(0);
  expect(a).toMatchObject({ status: "failed", checkedBy: "examples", verdict: "Wrong on example 1", unsent: expect.stringMatching(/connected/) });
  expect(await practice.send(a.id)).toMatchObject({ status: "accepted", checkedBy: "leetcode", unsent: "", durationS: 600 });
});

it("falls back to the built-in copy, then gets LeetCode's id when submitting", async () => {
  remote.override = () => new Error("offline");
  const slug = "koko-eating-bananas";
  expect(await practice.open(slug)).toMatchObject({ source: "builtin", questionId: "" });
  await expect(practice.open("lru-cache")).rejects.toThrow(/reach LeetCode/);
  remote.override = null;
  expect(await practice.submit({ ...work, slug }, examples(true), true)).toMatchObject({ status: "accepted", leetcodeId: "42" });
  expect(await store.problem(slug)).toMatchObject({ source: "leetcode", questionId: "907" });
});

it("only removes a problem that has no tries", async () => {
  await practice.open("koko");
  await practice.submit(work, null, false);
  await store.removeProblem("koko");
  expect(await store.problem("koko")).not.toBeNull();
  await practice.open("other");
  await store.removeProblem("other");
  expect(await store.problem("other")).toBeNull();
});
