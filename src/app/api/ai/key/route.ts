import { checkKey, CoachError } from "@/lib/ai/openrouter";
import { saveSecret } from "@/lib/server/env-file";
import { isFromThisApp } from "@/lib/server/same-origin";

/** Checks an OpenRouter key and saves it on this computer. An empty key removes the saved one. Never sends it back. */
export async function POST(request: Request) {
  if (!isFromThisApp(request.headers)) return Response.json({ error: "Not allowed." }, { status: 403 });
  const body = await request.json().catch(() => null);
  const key = typeof body?.key === "string" ? body.key.trim() : null;
  if (key === null) return Response.json({ error: "That request wasn't understood." }, { status: 400 });
  // Anything else could add lines of its own to the file.
  if (key && !/^[\w-]{8,300}$/.test(key)) return Response.json({ error: "That doesn't look like a key. It should start with sk-or-." }, { status: 400 });
  try {
    if (key) await checkKey(key);
  } catch (error) {
    if (!(error instanceof CoachError)) throw error;
    return Response.json({ error: error.code === 401 ? "OpenRouter didn't accept that key. Copy it again, all of it." : error.message }, { status: 502 });
  }
  try {
    await saveSecret("OPENROUTER_API_KEY", key);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Couldn't write to .env.local in the app's folder." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
