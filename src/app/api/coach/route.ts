import { coach, CoachError } from "@/lib/ai/coach";
import { parseHelp } from "@/lib/ai/request";
import { isFromThisApp } from "@/lib/server/same-origin";

/** Streams help as lines of JSON: {"text"} for each piece, then {"done"} or {"error"}. */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const help = parseHelp(await request.json().catch(() => null));
  if (!help) return Response.json({ error: "That request wasn't understood." }, { status: 400 });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: object) => controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      try {
        for await (const text of coach(help, request.signal)) send({ text });
        send({ done: true });
      } catch (error) {
        if (request.signal.aborted) return;
        if (!(error instanceof CoachError)) console.error(error);
        send({ error: error instanceof CoachError ? error.message : "Something went wrong. Try again." });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
}
