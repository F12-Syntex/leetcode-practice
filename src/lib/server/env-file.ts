import "server-only";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const ENV_FILE = path.join(/*turbopackIgnore: true*/ process.cwd(), ".env.local");

/** The file's text with one value changed, and every other line as it was. An empty value takes the line out. */
export function withValue(text: string, name: string, value: string): string {
  const rest = text.split(/\r?\n/).filter((line) => !new RegExp(`^\\s*(export\\s+)?${name}\\s*=`).test(line));
  while (rest.at(-1) === "") rest.pop();
  if (value) rest.push(`${name}=${value}`);
  return rest.length ? `${rest.join("\n")}\n` : "";
}

/** Saves a secret in .env.local. The server only reads that file when it starts, so this tells it too. */
export async function saveSecret(name: string, value: string): Promise<void> {
  const text = await readFile(ENV_FILE, "utf8").catch((e: NodeJS.ErrnoException) => {
    if (e.code === "ENOENT") return "";
    throw e;
  });
  await writeFile(ENV_FILE, withValue(text, name, value), { mode: 0o600 });
  if (value) process.env[name] = value;
  else delete process.env[name];
}
