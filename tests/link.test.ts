import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Link } from "@/lib/server/link";

const open = () => new AbortController().signal;
let link: Link;

beforeEach(() => {
  vi.useFakeTimers();
  link = new Link();
});
afterEach(() => vi.useRealTimers());

it("says what is missing instead of waiting", async () => {
  await expect(link.call("username", [])).rejects.toMatchObject({ kind: "no_extension" });
  void link.next(false, open());
  expect(link.state()).toBe("closed");
  await expect(link.call("username", [])).rejects.toMatchObject({ kind: "no_tab" });
});

it("hands a job to the waiting extension and returns its answer", async () => {
  const asked = link.next(true, open());
  const answer = link.call("problem", ["two-sum"]);
  const job = (await asked)!;
  expect(job).toMatchObject({ action: "problem", args: ["two-sum"] });
  link.finish({ type: "done", id: job.id, value: { slug: "two-sum" } });
  await expect(answer).resolves.toEqual({ slug: "two-sum" });
});

it("passes on why LeetCode said no", async () => {
  const asked = link.next(true, open());
  const answer = link.call("submit", [{}]);
  link.finish({ type: "done", id: (await asked)!.id, error: "signed_out" });
  await expect(answer).rejects.toMatchObject({ kind: "signed_out" });
});

it("gives two jobs at once to the extension one after the other", async () => {
  const first = link.next(true, open());
  void link.call("problem", ["a"]);
  void link.call("problem", ["b"]);
  expect((await first)?.args).toEqual(["a"]);
  expect((await link.next(true, open()))?.args).toEqual(["b"]);
});

it("doesn't lose a job to a question that was called off", async () => {
  const control = new AbortController();
  const off = link.next(true, control.signal);
  control.abort();
  expect(await off).toBeNull();
  const answer = link.call("username", []);
  const job = (await link.next(true, open()))!;
  link.finish({ type: "done", id: job.id, value: null });
  await expect(answer).resolves.toBeNull();
});

it("never sends a submission late, after the app gave up on it", async () => {
  const control = new AbortController();
  void link.next(true, control.signal);
  control.abort();
  await Promise.resolve();
  const answer = expect(link.call("submit", [{}])).rejects.toMatchObject({ kind: "no_extension" });
  await vi.advanceTimersByTimeAsync(5_000);
  await answer;
  const later = link.next(true, open());
  await vi.advanceTimersByTimeAsync(20_000);
  expect(await later).toBeNull();
});

it("notices when the extension has gone", async () => {
  const asked = link.next(true, open());
  await vi.advanceTimersByTimeAsync(20_000);
  expect(await asked).toBeNull();
  expect(link.state()).toBe("ready");
  await vi.advanceTimersByTimeAsync(10_001);
  expect(link.state()).toBe("missing");
});
