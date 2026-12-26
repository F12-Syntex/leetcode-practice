import { CoachError, findBug } from "@/lib/ai/coach";
import { parseContext } from "@/lib/ai/request";
import { isFromThisApp } from "@/lib/server/same-origin";

/** Finds the line a failed solution goes wrong on. */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const context = parseContext(await request.json().catch(() => null));
  if (!context) return Response.json({ error: "That request wasn't understood." }, { status: 400 });
  try {
    return Response.json(await findBug(context, request.signal));
  } catch (error) {
    if (!(error instanceof CoachError)) throw error;
    return Response.json({ error: error.message }, { status: 502 });
  }
}
