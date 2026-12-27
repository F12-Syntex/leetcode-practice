import type { Trace } from "./moments";
import { execute, type Job } from "./execute";
import { trace } from "./trace";

export type Order =
  | { kind: "run"; job: Job }
  /** Also says what every line did. */
  | { kind: "trace"; job: Job }
  /** Counts how often each line runs as the input grows. `grow` is JavaScript that makes the input. */
  | { kind: "grow"; job: Job; grow: string; sizes: number[] };

/** Code that runs here has no need to reach the network or anything that is saved. */
const CLOSED = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "indexedDB", "caches", "importScripts", "Worker", "BroadcastChannel"];
function close() {
  for (const name of CLOSED) {
    for (let on: object | null = self; on; on = Object.getPrototypeOf(on)) {
      try {
        if (Object.hasOwn(on, name)) Object.defineProperty(on, name, { value: undefined });
      } catch {}
    }
  }
}

function grown({ job, grow, sizes }: Extract<Order, { kind: "grow" }>): { size: number; counts: number[] }[] {
  const make = new Function(`return (${grow}\n)`)() as (n: number) => unknown[];
  const cases = sizes.map((n) => ({ input: make(n).map((v) => JSON.stringify(v)).join("\n"), expected: null }));
  const { result, cases: ran } = trace({ ...job, cases });
  // A size that was too much for it stops the rest, and its own counts aren't whole.
  return ran.slice(0, result.cases.length).map((t: Trace, i) => ({ size: sizes[i], counts: t.counts }));
}

addEventListener("message", ({ data }: MessageEvent<Order>) => {
  close();
  if (data.kind === "run") return postMessage(execute(data.job));
  if (data.kind === "trace") return postMessage(trace(data.job));
  try {
    postMessage(grown(data));
  } catch {
    postMessage([]);
  }
});
postMessage("ready");
