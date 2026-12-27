import type { Case, Problem, RunResult } from "../types";
import type { Job } from "./execute";
import type { Traced } from "./moments";
import type { Order } from "./worker";

const LIMIT_MS = 3_000;
const ENDLESS = "Stopped after 3 seconds. Is there a loop that never ends?";
const NO_START = "Couldn't start the code runner. Reload the page and try again.";

const isPython = (lang: string) => lang === "python" || lang === "python3";

/** Whether the examples can be checked in the browser, without LeetCode. */
export const runsHere = (problem: Problem, lang: string) =>
  (lang === "javascript" || isPython(lang)) && problem.signature !== null && problem.cases.length > 0;

/** Whether what went wrong here surely goes wrong on LeetCode too. Its "Python" is Python 2, which is only imitated here, and it has more to import. */
export const isSure = (lang: string, { ok, error }: RunResult) => ok || (lang !== "python" && !/ModuleNotFoundError|ImportError|code runner/.test(error ?? ""));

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
      finish(stopped(e.message || NO_START));
    };
    worker.onmessage = (e: MessageEvent<T | "ready">) => {
      if (e.data !== "ready") return finish(e.data);
      // The clock starts once the worker has loaded, so a slow start isn't blamed on the code.
      timer = setTimeout(() => finish(stopped(ENDLESS)), LIMIT_MS);
      worker.postMessage(order);
    };
  });
}

/** Python, once it has started. Null when it couldn't be. */
let python: Promise<Worker | null> | null = null;
function startPython(): Promise<Worker | null> {
  return (python ??= new Promise((resolve) => {
    const worker = new Worker(new URL("./python-worker.ts", import.meta.url), { type: "module" });
    const broken = () => {
      worker.terminate();
      python = null;
      resolve(null);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      broken();
    };
    worker.onmessage = (e) => (e.data === "ready" ? resolve(worker) : broken());
  }));
}

/** One thing at a time, in the order they were asked for. */
let queue: Promise<unknown> = Promise.resolve();
function inPython<T>(order: Order, stopped: (error: string) => T): Promise<T> {
  const next = queue.then(async () => {
    const worker = await startPython();
    if (!worker) return stopped(NO_START);
    return new Promise<T>((resolve) => {
      const giveUp = (why: string) => {
        clearTimeout(timer);
        worker.terminate();
        python = null;
        resolve(stopped(why));
        // Ready again for the next try.
        void startPython();
      };
      const timer = setTimeout(() => giveUp(ENDLESS), LIMIT_MS);
      worker.onerror = (e) => {
        e.preventDefault();
        giveUp(NO_START);
      };
      worker.onmessage = (e: MessageEvent<T | null>) => {
        if (e.data === null) return giveUp(NO_START);
        clearTimeout(timer);
        resolve(e.data);
      };
      worker.postMessage(order);
    });
  });
  queue = next;
  return next;
}

/** Starts what a language needs before it is asked for, so the first run is quick. */
export function getReady(problem: Problem, lang: string) {
  if (isPython(lang) && runsHere(problem, lang)) void startPython();
}

const failed = (error: string): RunResult => ({ ok: false, error, line: null, cases: [] });
const jobFor = (problem: Problem, code: string, cases: Case[]): Job => ({ code, signature: problem.signature!, cases, anyOrder: problem.anyOrder });
const send = <T>(lang: string, order: Order, stopped: (error: string) => T) =>
  isPython(lang) ? inPython({ ...order, job: { ...order.job, old: lang === "python" } } as unknown as Order, stopped) : inWorker(order, stopped);

/** Checks code against the examples. */
export const runHere = (problem: Problem, lang: string, code: string): Promise<RunResult> => send(lang, { kind: "run", job: jobFor(problem, code, problem.cases) }, failed);

/** Runs code and says what every line did, on the examples unless it is given something else. */
export const traceHere = (problem: Problem, lang: string, code: string, cases: Case[] = problem.cases): Promise<Traced> =>
  send(lang, { kind: "trace", job: jobFor(problem, code, cases) }, (error): Traced => ({ result: failed(error), cases: [] }));

/** How often each line runs for bigger and bigger inputs. Stops at the size that is too much. */
export const growHere = (problem: Problem, lang: string, code: string, grow: string, sizes: number[]) =>
  send<{ size: number; counts: number[] }[]>(lang, { kind: "grow", job: jobFor(problem, code, []), grow, sizes }, () => []);
