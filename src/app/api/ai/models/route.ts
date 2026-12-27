import type { Model } from "@/lib/ai/models";
import { CoachError, models } from "@/lib/ai/openrouter";
import { isFromThisApp } from "@/lib/server/same-origin";

/** The models to pick from. */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  try {
    return Response.json((await models()).map(({ id, name, price }): Model => ({ id, name, price })));
  } catch (error) {
    if (!(error instanceof CoachError)) throw error;
    return Response.json({ error: error.message }, { status: 502 });
  }
}
