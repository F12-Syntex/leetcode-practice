// Puts Python where the browser can load it from, so solutions run without LeetCode or a network.
import { cp, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));

await mkdir(at("../public/python"), { recursive: true });
for (const file of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "pyodide-lock.json", "python_stdlib.zip"]) {
  await cp(at(`../node_modules/pyodide/${file}`), at(`../public/python/${file}`));
}
