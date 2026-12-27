import "server-only";
import type { Action } from "../leetcode/api";
import { isLeetCodeErrorKind, LeetCodeError } from "../leetcode/error";
import type { FromExtension, Job, LinkState } from "../leetcode/link";

/** How long the extension's question stays open. A browser stops an extension that waits 30 seconds. */
const HOLD_MS = 20_000;
/** The extension asks again straight after an answer, so a longer silence means it is gone. */
const GONE_MS = 10_000;
/** How long a job may wait for the extension to pick it up. */
const PICKUP_MS = 5_000;
/** Judging a submission can take a while. */
const ANSWER_MS = 150_000;

interface Pending {
  settle: (done: Extract<FromExtension, { type: "done" }>) => void;
}

/** Hands LeetCode calls to the extension and waits for what it brings back. */
export class Link {
  private readonly jobs: Job[] = [];
  private readonly pending = new Map<string, Pending>();
  private readonly waiting = new Set<() => void>();
  private lastSeen = -Infinity;
  private tab = false;

  state(): LinkState {
    if (!this.waiting.size && Date.now() - this.lastSeen > GONE_MS) return "missing";
    return this.tab ? "ready" : "closed";
  }

  /** The extension asks for work. Null when there was none for a while. */
  async next(tab: boolean, signal: AbortSignal): Promise<Job | null> {
    this.tab = tab;
    this.lastSeen = Date.now();
    if (!this.jobs.length) {
      await new Promise<void>((resolve) => {
        const wake = () => {
          clearTimeout(timer);
          this.waiting.delete(wake);
          signal.removeEventListener("abort", wake);
          resolve();
        };
        const timer = setTimeout(wake, HOLD_MS);
        signal.addEventListener("abort", wake);
        this.waiting.add(wake);
      });
      this.lastSeen = Date.now();
    }
    // A job given to a question that was called off would be lost.
    return signal.aborted ? null : (this.jobs.shift() ?? null);
  }

  /** The extension brings back an answer. */
  finish(done: Extract<FromExtension, { type: "done" }>) {
    this.pending.get(done.id)?.settle(done);
  }

  call(action: Action, args: unknown[]): Promise<unknown> {
    const state = this.state();
    if (state !== "ready") return Promise.reject(new LeetCodeError(state === "closed" ? "no_tab" : "no_extension"));

    const job: Job = { id: crypto.randomUUID(), action, args };
    return new Promise((resolve, reject) => {
      const end = () => {
        clearTimeout(pickup);
        clearTimeout(answer);
        this.pending.delete(job.id);
      };
      const fail = (kind: ConstructorParameters<typeof LeetCodeError>[0]) => {
        end();
        reject(new LeetCodeError(kind));
      };
      const pickup = setTimeout(() => {
        const i = this.jobs.indexOf(job);
        if (i < 0) return;
        this.jobs.splice(i, 1);
        fail("no_extension");
      }, PICKUP_MS);
      const answer = setTimeout(() => fail("unreachable"), ANSWER_MS);
      this.pending.set(job.id, {
        settle: ({ value, error }) => {
          if (error) return fail(isLeetCodeErrorKind(error) ? error : "changed");
          end();
          resolve(value ?? null);
        },
      });
      this.jobs.push(job);
      this.waiting.values().next().value?.();
    });
  }
}

// Every route has to share one link, and a hot reload in development must not drop it.
const shared = globalThis as typeof globalThis & { leetcodeLink?: Link };
export const link = () => (shared.leetcodeLink ??= new Link());
