import { SETTINGS, store } from "@/components/shell/app-state";
import type { HelpRequest } from "@/lib/ai/help";
import { addUse, type MonthUse, type Use } from "@/lib/ai/use";
import { Unusable } from "@/lib/teach/answers";

const FAILED = "Couldn't reach the app's own server. Is it still running?";

/** Asks for help and calls `onText` with everything so far, each time more arrives. Throws a readable message. */
export async function askAi(request: HelpRequest, onText: (text: string) => void, signal: AbortSignal): Promise<string> {
  const model = await store.setting<string>(SETTINGS.model);
  const reply = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...request, model }), signal }).catch((e) => {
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
      const part: { text?: string; use?: Use; done?: boolean; error?: string } = JSON.parse(line);
      if (part.error) throw new Error(part.error);
      if (part.done) return text;
      const { use } = part;
      if (use) void store.updateSetting<MonthUse>(SETTINGS.aiUse, (kept) => addUse(kept, use, Date.now()));
      if (part.text) onText((text += part.text));
    }
  }
}

/**
 * Asks for an answer that has to fit a form. `read` turns the text into it, or throws Unusable, and then the
 * model gets one more go with what was wrong.
 */
export async function askFor<T>(
  request: Omit<HelpRequest, "redo">,
  read: (text: string) => T | Promise<T>,
  { signal, onText = () => {}, onUnusable = () => {} }: { signal: AbortSignal; onText?: (text: string) => void; onUnusable?: (answer: string, why: string) => void },
): Promise<{ value: T; answer: string }> {
  let redo = "";
  for (let go = 0; go < 2; go++) {
    const answer = await askAi({ ...request, redo }, onText, signal);
    try {
      return { value: await read(answer), answer };
    } catch (error) {
      if (!(error instanceof Unusable)) throw error;
      redo = error.message;
      onUnusable(answer, redo);
    }
  }
  throw new Error(`This model's answer couldn't be used, twice in a row. Try again, or pick another model in Settings. What was wrong: ${redo}`);
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Something went wrong. Try again.");
