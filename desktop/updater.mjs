import { spawn } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { cp, rename, rm } from "node:fs/promises";
import path from "node:path";

const FETCH_TIMEOUT = 15_000;
/** How long to leave a version alone after it failed to build. */
const RETRY_AFTER = 60 * 60_000;
const MAX_LOG = 1_000_000;

/** What a lock file installs, without the app's own version, which changes with every commit. */
function dependencies(lock) {
  const { packages } = JSON.parse(lock);
  return JSON.stringify({ ...packages, "": { ...packages[""], version: null } });
}

/**
 * Keeps a copy of the repo on the latest main, built and ready to run.
 *
 * An update either finishes or leaves the old version as it was. The old build is moved aside
 * first, and state.json says an update is under way until confirm() is called. Anything that
 * stops it, even the computer turning off, is undone by the next update() or rollback().
 */
export function createUpdater({ home, repo, build = "npm run build", install = "npm ci --include=dev --no-audit --no-fund" }) {
  const clone = path.join(home, "app");
  const backup = path.join(home, "backup");
  const stateFile = path.join(home, "state.json");
  const logFile = path.join(home, "logs", "update.log");
  const at = (...parts) => path.join(clone, ...parts);

  mkdirSync(path.dirname(logFile), { recursive: true });
  if (existsSync(logFile) && statSync(logFile).size > MAX_LOG) writeFileSync(logFile, "");

  function readState() {
    try {
      return { installed: null, pending: null, failed: null, ...JSON.parse(readFileSync(stateFile, "utf8")) };
    } catch {
      return { installed: null, pending: null, failed: null };
    }
  }

  function writeState(change) {
    const next = { ...readState(), ...change };
    writeFileSync(`${stateFile}.tmp`, JSON.stringify(next, null, 2));
    renameSync(`${stateFile}.tmp`, stateFile);
  }

  const remove = (target) => rm(target, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });

  /** Moves a folder, waiting out the moments when Windows still has a file in it open. */
  async function move(from, to) {
    for (let tries = 0; ; tries++) {
      try {
        return await rename(from, to);
      } catch (error) {
        if (tries >= 10 || !["EPERM", "EBUSY", "EACCES"].includes(error.code)) throw error;
        await new Promise((done) => setTimeout(done, 200));
      }
    }
  }

  function run(command, { cwd = clone, signal, timeout, quiet = false } = {}) {
    return new Promise((resolve, reject) => {
      signal?.throwIfAborted();
      const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
      delete env.NODE_ENV;
      delete env.ELECTRON_RUN_AS_NODE;
      // npm is a .cmd file on Windows, which only starts through a shell.
      const child = spawn(command, { cwd, env, shell: true, windowsHide: true, detached: process.platform !== "win32" });
      const log = createWriteStream(logFile, { flags: "a" });
      log.write(`\n[${new Date().toISOString()}] ${command}\n`);
      let output = "";
      const keep = (chunk) => {
        output += chunk;
        if (!quiet) log.write(chunk);
      };
      child.stdout.on("data", keep);
      child.stderr.on("data", keep);

      const stop = () => {
        if (process.platform === "win32") spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true });
        // The shell leads a group of its own, so what it started stops too.
        else process.kill(-child.pid);
      };
      const timer = timeout && setTimeout(stop, timeout);
      signal?.addEventListener("abort", stop, { once: true });

      const finish = (error) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", stop);
        log.end();
        if (error) reject(error);
        else resolve(output.trim());
      };
      child.on("error", finish);
      child.on("close", (code) => {
        if (signal?.aborted) finish(signal.reason);
        else finish(code === 0 ? null : new Error(`"${command}" stopped with code ${code}.\n${output.slice(-2000)}`));
      });
    });
  }

  /** Puts the last working version back. Safe to run again if it is itself interrupted. */
  async function rollback() {
    const { pending } = readState();
    if (!pending) return;
    for (const name of [".next", "node_modules"]) {
      if (!existsSync(path.join(backup, name))) continue;
      await remove(at(name));
      await move(path.join(backup, name), at(name));
    }
    if (pending.from) {
      await remove(at(".git", "index.lock"));
      await run(`git reset --hard ${pending.from}`);
      const extension = path.join(backup, "extension");
      if (existsSync(extension)) {
        await remove(at("extension", "dist"));
        await cp(extension, at("extension", "dist"), { recursive: true });
      }
    }
    writeState({ pending: null });
  }

  /** Call once the new version has been seen running. Until then it can still be rolled back. */
  async function confirm() {
    const { pending } = readState();
    if (!pending) return;
    writeState({ installed: pending.to, pending: null, failed: null });
    await remove(backup).catch(() => {});
  }

  /** Undoes the update and leaves that version alone for a while. */
  async function reject() {
    const { pending } = readState();
    await rollback();
    if (pending) writeState({ failed: { sha: pending.to, at: Date.now() } });
  }

  const isReady = () => Boolean(readState().installed) && existsSync(at(".next", "BUILD_ID")) && existsSync(at("node_modules"));

  async function needsInstall(installed, target) {
    if (!installed || !existsSync(at("node_modules"))) return true;
    const [before, after] = await Promise.all([installed, target].map((sha) => run(`git show ${sha}:package-lock.json`, { quiet: true })));
    return dependencies(before) !== dependencies(after);
  }

  /**
   * Resolves to what happened: "current", "updated" (then call confirm or reject), "offline",
   * "skipped" (stopped through the signal), or "failed".
   * @param {{ signal?: AbortSignal, onStep?: (step: string) => void }} options
   */
  async function update({ signal, onStep = () => {} } = {}) {
    await rollback();
    onStep("check");

    let target;
    try {
      if (!existsSync(at(".git"))) {
        await remove(`${clone}.new`);
        await run(`git clone --branch main "${repo}" "${clone}.new"`, { cwd: home, signal });
        await move(`${clone}.new`, clone);
      }
      await run("git fetch origin main", { signal, timeout: FETCH_TIMEOUT });
      target = await run("git rev-parse FETCH_HEAD", { signal });
    } catch (error) {
      return { status: signal?.aborted ? "skipped" : "offline", error };
    }

    const { installed, failed } = readState();
    if (target === installed && isReady()) return { status: "current" };
    if (isReady() && failed?.sha === target && Date.now() - failed.at < RETRY_AFTER) {
      return { status: "failed", error: new Error("This version didn't build earlier. It will be tried again later.") };
    }

    try {
      await remove(backup);
      mkdirSync(backup);
      // Copied, not moved: the browser may be running the extension from this folder.
      if (existsSync(at("extension", "dist"))) await cp(at("extension", "dist"), path.join(backup, "extension"), { recursive: true });
      const mustInstall = await needsInstall(installed, target);

      writeState({ pending: { from: installed, to: target } });
      onStep("download");
      if (existsSync(at(".next"))) await move(at(".next"), path.join(backup, ".next"));
      await run(`git reset --hard ${target}`, { signal });
      if (mustInstall) {
        onStep("install");
        if (existsSync(at("node_modules"))) await move(at("node_modules"), path.join(backup, "node_modules"));
        await run(install, { signal });
      }
      onStep("build");
      await run(build, { signal });

      const shellChanged = installed ? (await run(`git diff --name-only ${installed} ${target} -- desktop`)) !== "" : false;
      return { status: "updated", shellChanged };
    } catch (error) {
      if (signal?.aborted) {
        await rollback();
        return { status: "skipped", error };
      }
      await reject();
      return { status: "failed", error };
    }
  }

  return { update, confirm, reject, rollback, isReady, readState, clone };
}
