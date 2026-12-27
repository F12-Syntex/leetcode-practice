import { createWriteStream } from "node:fs";
import { createServer } from "node:net";
import path from "node:path";
import { utilityProcess } from "electron";
import { ADDRESS, CLONE_DIR, HOST, LOG_DIR, PORT } from "./paths.mjs";

const START_TIMEOUT = 30_000;

const isPortFree = () =>
  new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen(PORT, HOST, () => probe.close(() => resolve(true)));
  });

/** Runs `next start` for the built app and resolves once it answers. It stops when Electron does. */
export async function startServer({ onExit }) {
  if (!(await isPortFree())) {
    throw new Error(`Another program is using port ${PORT}. Your data is tied to that address, so the app won't move to a different one. Close the other program and try again.`);
  }

  const child = utilityProcess.fork(path.join(CLONE_DIR, "node_modules", "next", "dist", "bin", "next"), ["start", "-H", HOST, "-p", String(PORT)], {
    cwd: CLONE_DIR,
    env: { ...process.env, NODE_ENV: "production" },
    stdio: "pipe",
    serviceName: "Redo for LeetCode server",
  });
  const log = createWriteStream(path.join(LOG_DIR, "server.log"));
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });

  let stopping = false;
  let exited = false;
  let ready = false;
  const gone = new Promise((resolve) => {
    child.once("exit", () => {
      exited = true;
      log.end();
      resolve();
      if (ready && !stopping) onExit();
    });
  });
  const stop = () => {
    stopping = true;
    if (!exited) child.kill();
    return gone;
  };

  const deadline = Date.now() + START_TIMEOUT;
  while (!exited && Date.now() < deadline) {
    const answer = await fetch(ADDRESS, { signal: AbortSignal.timeout(5000) }).catch(() => null);
    if (answer?.ok) {
      ready = true;
      return { stop };
    }
    await new Promise((done) => setTimeout(done, 100));
  }
  await stop();
  throw new Error("The app's server didn't start. The reason is in server.log.");
}
