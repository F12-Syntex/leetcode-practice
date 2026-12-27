import { findBug } from "@/lib/ai/coach";
import { CoachError } from "@/lib/ai/openrouter";
import { parseContext, parseModel } from "@/lib/ai/request";
import { isFromThisApp } from "@/lib/server/same-origin";

/** Finds the line a failed solution goes wrong on. */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const context = parseContext(body);
  if (!context) return Response.json({ error: "That request wasn't understood." }, { status: 400 });
  try {
    return Response.json(await findBug(context, parseModel(body), request.signal));
  } catch (error) {
    if (!(error instanceof CoachError)) throw error;
    return Response.json({ error: error.message }, { status: 502 });
  }
}
