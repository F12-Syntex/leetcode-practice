import { readFile } from "node:fs/promises";
import path from "node:path";
import type { FromExtension, ToExtension } from "@/lib/leetcode/link";
import { link } from "@/lib/server/link";
import { isFromExtension } from "@/lib/server/same-origin";

/** The extension asks for work here and brings the answers back. */
export async function POST(request: Request) {
  if (!isFromExtension(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const message = (await request.json().catch(() => null)) as FromExtension | null;
  if (message?.type === "done" && typeof message.id === "string") {
    link().finish(message);
    return Response.json({} satisfies ToExtension);
  }
  if (message?.type !== "ready") return Response.json({ error: "That request wasn't understood." }, { status: 400 });

  const job = await link().next(message.tab === true, request.signal);
  const reply: ToExtension = job ? { job } : { latest: await latest() };
  return Response.json(reply, { headers: { "cache-control": "no-store" } });
}

/** The version in extension/dist, which can be newer than the one the browser is running. */
async function latest(): Promise<string | undefined> {
  try {
    return JSON.parse(await readFile(path.join(process.cwd(), "extension/dist/manifest.json"), "utf8")).version;
  } catch {
    return undefined;
  }
}
