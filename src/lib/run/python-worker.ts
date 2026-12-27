import { close, inputs } from "./close";
import type { Traced } from "./moments";
import { teach, type Python, type PythonJob } from "./python";
import type { Order } from "./worker";

export type PythonOrder = Order & { job: PythonJob };

/** Starting Python takes a second or two, so this one stays for the next run. */
async function start() {
  // The build turns module workers into classic ones, which Pyodide turns away. It only looks for this, and works without it.
  Object.assign(globalThis, { importScripts: () => { throw new Error("Not here"); } });
  const from = `${location.origin}/python/`;
  const { loadPyodide } = (await import(/* turbopackIgnore: true */ `${from}pyodide.mjs`)) as { loadPyodide: (o: { indexURL: string }) => Promise<Python> };
  const solve = teach(await loadPyodide({ indexURL: from }));
  close();

  const answer = (order: PythonOrder) => {
    if (order.kind === "run") return solve(order.job, false).result;
    if (order.kind === "trace") return solve(order.job, "all");
    const { result, cases }: Traced = solve({ ...order.job, cases: inputs(order.grow, order.sizes) }, "counts");
    return cases.slice(0, result.cases.length).map((t, i) => ({ size: order.sizes[i], counts: t.counts }));
  };
  addEventListener("message", ({ data }: MessageEvent<PythonOrder>) => {
    try {
      postMessage(answer(data));
    } catch {
      postMessage(null);
    }
  });
  postMessage("ready");
}
start().catch(() => postMessage("broken"));
