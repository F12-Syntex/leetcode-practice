import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createUpdater } from "../desktop/updater.mjs";

let root: string;
let origin: string;
let home: string;

const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: origin, stdio: "pipe" }).toString().trim();
const read = (...parts: string[]) => readFileSync(path.join(home, "app", ...parts), "utf8").trim();

/** Pushes a version whose build and install only copy its name into the folders they would fill. */
function publish(name: string, { build = `out('.next','BUILD_ID');out('extension/dist','name')`, dependency = "1" } = {}) {
  const out = `const fs=require('fs');const out=(d,f)=>{fs.mkdirSync(d,{recursive:true});fs.writeFileSync(d+'/'+f,'${name}')};`;
  writeFileSync(path.join(origin, "build.js"), out + build);
  writeFileSync(path.join(origin, "install.js"), `${out}out('node_modules','name')`);
  writeFileSync(path.join(origin, "package-lock.json"), JSON.stringify({ version: name, packages: { "": { version: name }, "node_modules/x": { version: dependency } } }));
  writeFileSync(path.join(origin, ".gitignore"), ".next\nnode_modules\nextension/dist\n.env.local\n");
  git("add", ".");
  git("commit", "-m", name);
  return git("rev-parse", "HEAD");
}

const updater = () => createUpdater({ home, repo: origin, build: "node build.js", install: "node install.js" });

async function installed(name: string) {
  const sha = publish(name);
  const app = updater();
  expect((await app.update()).status).toBe("updated");
  await app.confirm();
  return sha;
}

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "updater-"));
  origin = path.join(root, "origin");
  home = path.join(root, "home");
  mkdirSync(origin);
  mkdirSync(home);
  git("init", "-b", "main");
});

afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

describe("desktop updater", { timeout: 30_000 }, () => {
  it("downloads and builds the app the first time", async () => {
    const sha = await installed("one");
    expect(read(".next", "BUILD_ID")).toBe("one");
    expect(updater().readState()).toEqual({ installed: sha, pending: null, failed: null });
    expect((await updater().update()).status).toBe("current");
  });

  it("moves to the newest version and keeps the keys file", async () => {
    await installed("one");
    writeFileSync(path.join(home, "app", ".env.local"), "KEY=1");
    await installed("two");
    expect(read(".next", "BUILD_ID")).toBe("two");
    expect(read(".env.local")).toBe("KEY=1");
    // Only the app's own version changed in the lock file, so nothing was installed again.
    expect(read("node_modules", "name")).toBe("one");
  });

  it("installs again when a dependency changed", async () => {
    await installed("one");
    publish("two", { dependency: "2" });
    await updater().update();
    expect(read("node_modules", "name")).toBe("two");
  });

  it("opens the version it has when offline", async () => {
    await installed("one");
    renameSync(origin, `${origin}-gone`);
    const app = updater();
    expect((await app.update()).status).toBe("offline");
    expect(app.isReady()).toBe(true);
    renameSync(`${origin}-gone`, origin);
  });

  it("goes back when the new version doesn't build, and doesn't retry it at once", async () => {
    const one = await installed("one");
    const two = publish("two", { dependency: "2", build: `out('.next','half');out('extension/dist','name');process.exit(1)` });
    const app = updater();
    expect((await app.update()).status).toBe("failed");
    expect(read(".next", "BUILD_ID")).toBe("one");
    expect(existsSync(path.join(home, "app", ".next", "half"))).toBe(false);
    expect(read("node_modules", "name")).toBe("one");
    expect(read("extension", "dist", "name")).toBe("one");
    expect(app.readState()).toMatchObject({ installed: one, pending: null, failed: { sha: two } });

    const steps: string[] = [];
    expect((await app.update({ onStep: (step: string) => steps.push(step) })).status).toBe("failed");
    expect(steps).toEqual(["check"]);

    await installed("three");
    expect(read(".next", "BUILD_ID")).toBe("three");
  });

  it("goes back when the new version builds but doesn't run", async () => {
    await installed("one");
    publish("two");
    const app = updater();
    expect((await app.update()).status).toBe("updated");
    await app.reject();
    expect(read(".next", "BUILD_ID")).toBe("one");
  });

  it("undoes an update that was cut off, such as by a power cut", async () => {
    const one = await installed("one");
    const two = publish("two");
    // The state on disk partway through a build: the old build moved aside, half a new one in place.
    cpSync(path.join(home, "app", ".next"), path.join(home, "backup", ".next"), { recursive: true });
    writeFileSync(path.join(home, "app", ".next", "BUILD_ID"), "half");
    writeFileSync(path.join(home, "state.json"), JSON.stringify({ installed: one, pending: { from: one, to: two }, failed: null }));
    renameSync(origin, `${origin}-gone`);
    expect((await updater().update()).status).toBe("offline");
    expect(read(".next", "BUILD_ID")).toBe("one");
    renameSync(`${origin}-gone`, origin);
  });

  it("stops and goes back when skipped", async () => {
    await installed("one");
    publish("two", { build: `out('.next','half');setTimeout(()=>{},60000)` });
    const stop = new AbortController();
    const app = updater();
    const result = await app.update({ signal: stop.signal, onStep: (step: string) => void (step === "build" && setTimeout(() => stop.abort(), 700)) });
    expect(result.status).toBe("skipped");
    expect(read(".next", "BUILD_ID")).toBe("one");
    expect(app.readState().failed).toBe(null);
  });
});
