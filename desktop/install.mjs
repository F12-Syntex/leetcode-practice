// Installs the desktop app for this Windows account, or replaces it with a newer Electron.
// The first launch downloads and builds the app itself, then adds it to the Start menu.
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rename, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { packager } from "@electron/packager";
import { APP_NAME, HOME, PROGRAM_NAME } from "./paths.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const program = path.join(HOME, "program");
const exe = path.join(program, `${PROGRAM_NAME}.exe`);

await mkdir(HOME, { recursive: true });
const out = await mkdtemp(path.join(HOME, "packing-"));

try {
  const [packed] = await packager({
    dir: here,
    out,
    name: APP_NAME,
    executableName: PROGRAM_NAME,
    icon: path.join(here, "icon.ico"),
    asar: false,
    ignore: [/^\/node_modules/, /^\/(install|make-icon)\.mjs$/, /^\/package-lock\.json$/],
    quiet: true,
  });
  try {
    await rm(program, { recursive: true, force: true });
    await rename(packed, program);
  } catch (error) {
    if (!["EPERM", "EBUSY", "EACCES"].includes(error.code)) throw error;
    console.error(`${APP_NAME} is open. Close it and run this again.`);
    process.exitCode = 1;
  }
} finally {
  await rm(out, { recursive: true, force: true });
}

if (!process.exitCode) {
  console.log(`Installed in ${program}`);
  if (!process.argv.includes("--no-open")) spawn(exe, ["--install"], { detached: true, stdio: "ignore" }).unref();
}
