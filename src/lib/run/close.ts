/** Code that runs here has no need to reach the network or anything that is saved. */
const CLOSED = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "indexedDB", "caches", "importScripts", "Worker", "BroadcastChannel"];

export function close() {
  for (const name of CLOSED) {
    for (let on: object | null = self; on; on = Object.getPrototypeOf(on)) {
      try {
        if (Object.hasOwn(on, name)) Object.defineProperty(on, name, { value: undefined });
      } catch {}
    }
  }
}

/** Inputs of the sizes asked for, made by a piece of JavaScript from the AI. */
export function inputs(grow: string, sizes: number[]): { input: string; expected: null }[] {
  const make = new Function(`return (${grow}\n)`)() as (n: number) => unknown[];
  return sizes.map((n) => ({ input: make(n).map((v) => JSON.stringify(v)).join("\n"), expected: null }));
}
