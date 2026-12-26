import type { Problem, RunResult } from "../types";
import type { Job } from "./execute";

const LIMIT_MS = 3_000;

/** Whether the examples can be checked in the browser, without LeetCode. */
export const runsHere = (problem: Problem, lang: string) =>
  lang === "javascript" && problem.signature !== null && problem.cases.length > 0;

/** Checks JavaScript against the examples in a worker, which is stopped if it never finishes. */
export function runHere(problem: Problem, code: string): Promise<RunResult> {
  const job: Job = { code, signature: problem.signature!, cases: problem.cases, anyOrder: problem.anyOrder };
  return new Promise((resolve) => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (result: RunResult) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    const stop = (error: string) => finish({ ok: false, error, line: null, cases: [] });
    worker.onerror = (e) => {
      e.preventDefault();
      stop(e.message || "Couldn't start the code runner. Reload the page and try again.");
    };
    worker.onmessage = (e: MessageEvent<RunResult | "ready">) => {
      if (e.data !== "ready") return finish(e.data);
      // The clock starts once the worker has loaded, so a slow start isn't blamed on the code.
      timer = setTimeout(() => stop("Stopped after 3 seconds. Is there a loop that never ends?"), LIMIT_MS);
      worker.postMessage(job);
    };
  });
}
