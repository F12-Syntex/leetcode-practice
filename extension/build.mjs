// Puts the finished extension in extension/dist, the folder to load in the browser.
import { build } from "esbuild";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
const json = async (path) => JSON.parse(await readFile(at(path), "utf8"));

await mkdir(at("dist"), { recursive: true });
await build({ entryPoints: [at("background.ts")], outfile: at("dist/background.js"), bundle: true, format: "esm", target: "chrome120", logLevel: "warning" });
await cp(at("icon.png"), at("dist/icon.png"));
// Written last: the running extension restarts itself when it sees a new version here.
const manifest = { ...(await json("manifest.json")), version: (await json("../package.json")).version };
await writeFile(at("dist/manifest.json"), JSON.stringify(manifest, null, 2));
