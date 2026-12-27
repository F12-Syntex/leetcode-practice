import { SETTINGS, store } from "@/components/shell/app-state";
import type { Bug, CodeContext, HelpRequest } from "@/lib/ai/help";

const FAILED = "Couldn't reach the app's own server. Is it still running?";

const post = async (path: string, body: object, signal: AbortSignal) => {
  const model = await store.setting<string>(SETTINGS.model);
  return fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, model }), signal });
};

/** Asks for help and calls `onText` with everything so far, each time more arrives. Throws a readable message. */
export async function askAi(request: HelpRequest, onText: (text: string) => void, signal: AbortSignal): Promise<string> {
  const reply = await post("/api/coach", request, signal).catch((e) => {
    throw signal.aborted ? e : new Error(FAILED);
  });
  if (!reply.ok || !reply.body) throw new Error((await reply.json().catch(() => null))?.error ?? FAILED);

  const reader = reply.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  let waiting = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) throw new Error("The answer stopped halfway. Try again.");
    waiting += value;
    const lines = waiting.split("\n");
    waiting = lines.pop()!;
    for (const line of lines) {
      const part: { text?: string; done?: boolean; error?: string } = JSON.parse(line);
      if (part.error) throw new Error(part.error);
      if (part.done) return text;
      onText((text += part.text ?? ""));
    }
  }
}

export async function askForBug(context: CodeContext, signal: AbortSignal): Promise<Bug> {
  const reply = await post("/api/coach/bug", context, signal).catch((e) => {
    throw signal.aborted ? e : new Error(FAILED);
  });
  const body = await reply.json().catch(() => null);
  if (!reply.ok || !body || body.error) throw new Error(body?.error ?? FAILED);
  return body;
}
