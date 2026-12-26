import { coach, CoachError, HELP_KINDS, type HelpKind } from "@/lib/ai/coach";
import { isFromThisApp } from "@/lib/same-origin";
import { app } from "@/lib/server";

const MAX_CODE = 100_000;

interface Body {
  slug: string;
  kind: HelpKind;
  lang: string;
  code: string;
  attemptId: number | null;
}

function parse(value: unknown): Body | null {
  if (typeof value !== "object" || value === null) return null;
  const { slug, kind, lang, code, attemptId = null } = value as Record<string, unknown>;
  if (typeof slug !== "string" || typeof lang !== "string" || typeof code !== "string") return null;
  if (code.length > MAX_CODE || !HELP_KINDS.includes(kind as HelpKind)) return null;
  if (attemptId !== null && typeof attemptId !== "number") return null;
  return { slug, kind: kind as HelpKind, lang, code, attemptId };
}

/**
 * Streams coaching as lines of JSON: {"text"} for each piece, then {"done"} or {"error"}.
 * A finished answer is saved with the problem.
 */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const body = parse(await request.json().catch(() => null));
  if (!body) return Response.json({ error: "That request wasn't understood." }, { status: 400 });

  const { store } = app();
  const problem = store.problem(body.slug);
  if (!problem) return Response.json({ error: "Open the problem first." }, { status: 404 });
  const found = body.attemptId === null ? null : store.attempt(body.attemptId);
  const attempt = found?.slug === body.slug ? found : null;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: object) => controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      let full = "";
      try {
        for await (const text of coach({ ...body, problem, attempt }, request.signal)) {
          full += text;
          send({ text });
        }
        store.addFeedback(body.slug, attempt?.id ?? null, body.kind, full, Date.now());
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
