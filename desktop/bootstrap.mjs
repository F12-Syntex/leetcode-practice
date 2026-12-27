import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { CLONE_DIR } from "./paths.mjs";

// The installed program rarely changes. The code it runs comes from the updated copy of the repo,
// so changes to the desktop app arrive like any other. The built-in copy is for the first launch,
// and for when the updated one can't be loaded.
const updated = path.join(CLONE_DIR, "desktop", "main.mjs");

try {
  await import(existsSync(updated) ? pathToFileURL(updated).href : "./main.mjs");
} catch (error) {
  console.error(error);
  await import("./main.mjs");
}
