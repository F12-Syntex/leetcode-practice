import type { Case, Problem, RunResult } from "../types";
import type { Job } from "./execute";
import type { Traced } from "./moments";
import type { Order } from "./worker";

const LIMIT_MS = 3_000;

/** Whether the examples can be checked in the browser, without LeetCode. */
export const runsHere = (problem: Problem, lang: string) =>
  lang === "javascript" && problem.signature !== null && problem.cases.length > 0;

/** Does one thing in a worker, which is stopped if it never finishes. */
function inWorker<T>(order: Order, stopped: (error: string) => T): Promise<T> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: T) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      finish(stopped(e.message || "Couldn't start the code runner. Reload the page and try again."));
    };
    worker.onmessage = (e: MessageEvent<T | "ready">) => {
      if (e.data !== "ready") return finish(e.data);
      // The clock starts once the worker has loaded, so a slow start isn't blamed on the code.
      timer = setTimeout(() => finish(stopped("Stopped after 3 seconds. Is there a loop that never ends?")), LIMIT_MS);
      worker.postMessage(order);
    };
  });
}

const failed = (error: string): RunResult => ({ ok: false, error, line: null, cases: [] });
const jobFor = (problem: Problem, code: string, cases: Case[]): Job => ({ code, signature: problem.signature!, cases, anyOrder: problem.anyOrder });

/** Checks JavaScript against the examples. */
export const runHere = (problem: Problem, code: string): Promise<RunResult> => inWorker({ kind: "run", job: jobFor(problem, code, problem.cases) }, failed);

/** Runs JavaScript and says what every line did, on the examples unless it is given something else. */
export const traceHere = (problem: Problem, code: string, cases: Case[] = problem.cases): Promise<Traced> =>
  inWorker({ kind: "trace", job: jobFor(problem, code, cases) }, (error): Traced => ({ result: failed(error), cases: [] }));

/** How often each line runs for bigger and bigger inputs. Stops at the size that is too much. */
export const growHere = (problem: Problem, code: string, grow: string, sizes: number[]) =>
  inWorker<{ size: number; counts: number[] }[]>({ kind: "grow", job: jobFor(problem, code, []), grow, sizes }, () => []);
