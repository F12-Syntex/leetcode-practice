import "server-only";
import { AUTO, type Model } from "./models";

/** Tests put a stand-in here. */
const base = () => process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";

const LONGEST_MS = 180_000;
const MODELS_MS = 60 * 60_000;
const MAX_TOKENS = 8_000;

/** Its message can be shown as it is. */
export class CoachError extends Error {
  /** What OpenRouter answered with, if it was OpenRouter that refused. */
  code?: number;
}

export interface Ask {
  model: string;
  system: string;
  prompt: string;
  effort: "low" | "medium";
}

interface Listed extends Model {
  maxTokens: number | null;
  /** It can be held to a JSON schema. */
  schemas: boolean;
}

interface Choice {
  delta?: { content?: string | null };
  message?: { content?: string | null };
  finish_reason?: string | null;
}
interface Reply {
  choices?: Choice[];
  error?: { code?: number | string; message?: string; metadata?: { error_type?: string } };
}

const ELSEWHERE = "pick another one in Settings";

/** What went wrong, for a status from OpenRouter or a code sent halfway through an answer. */
export function explain(code: number, error?: Reply["error"]): CoachError {
  const type = error?.metadata?.error_type;
  const say = (text: string) => Object.assign(new CoachError(text, { cause: error }), { code });
  if (type === "refusal" || type === "content_policy_violation") return say(`This model declined to answer. Try again, or ${ELSEWHERE}.`);
  if (code === 401) return say("OpenRouter didn't accept your key. Check it in Settings.");
  if (code === 402) return say("Your OpenRouter credit has run out. Add some on openrouter.ai, or pick a free model in Settings.");
  if (code === 403) return say("OpenRouter blocked this request. Your key may have a limit on it.");
  if (code === 404) return say(`This model isn't available any more. Please ${ELSEWHERE}.`);
  if (code === 429) return say(`This model is busy, or you've reached its limit for now. Wait a moment, or ${ELSEWHERE}.`);
  if (code >= 400 && code < 500 && code !== 408) return say(`This model couldn't take the question. Please ${ELSEWHERE}.`);
  return say(`This model isn't answering right now. Try again, or ${ELSEWHERE}.`);
}

async function call(path: string, key: string | undefined, init: RequestInit = {}): Promise<Response> {
  let reply;
  try {
    reply = await fetch(base() + path, { ...init, cache: "no-store", headers: { "content-type": "application/json", ...(key && { authorization: `Bearer ${key}` }) } });
  } catch (error) {
    if (init.signal?.aborted && init.signal.reason?.name !== "TimeoutError") throw error;
    throw new CoachError("Couldn't reach OpenRouter. Check your connection.", { cause: error });
  }
  if (reply.ok) return reply;
  const body = (await reply.json().catch(() => null)) as Reply | null;
  throw explain(reply.status, body?.error);
}

async function ask({ model, system, prompt, effort }: Ask, more: object, signal?: AbortSignal): Promise<Response> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new CoachError("AI help isn't set up yet. Add your OpenRouter key in Settings.");
  const limit = AbortSignal.timeout(LONGEST_MS);
  const most = (await find(model))?.maxTokens;
  return call("/chat/completions", key, {
    method: "POST",
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
      max_tokens: Math.min(MAX_TOKENS, most || MAX_TOKENS),
      reasoning: { effort },
      ...more,
    }),
  });
}

function checkEnd(reason: string | null | undefined) {
  if (reason === "length") throw new CoachError("The answer was cut short. Try again.");
  if (reason === "content_filter") throw explain(403, { metadata: { error_type: "refusal" } });
}

/** The answer in pieces, as it is written. */
export async function* stream(question: Ask, signal?: AbortSignal): AsyncGenerator<string> {
  const reply = await ask(question, { stream: true }, signal);
  let end: string | null | undefined;
  let any = false;
  try {
    for await (const data of events(reply)) {
      if (data === "[DONE]") break;
      const part = JSON.parse(data) as Reply;
      if (part.error) throw explain(Number(part.error.code) || 500, part.error);
      const choice = part.choices?.[0];
      if (choice?.delta?.content) {
        any = true;
        yield choice.delta.content;
      }
      end = choice?.finish_reason ?? end;
    }
  } catch (error) {
    if (error instanceof CoachError || signal?.aborted) throw error;
    throw new CoachError("The answer stopped halfway. Try again.", { cause: error });
  }
  checkEnd(end);
  if (!end) throw new CoachError("The answer stopped halfway. Try again.");
  if (!any) throw new CoachError(`This model sent back nothing. Try again, or ${ELSEWHERE}.`);
}

/** The `data:` lines of a stream. Lines that start with a colon only keep the connection open. */
async function* events(reply: Response): AsyncGenerator<string> {
  const decoder = new TextDecoder();
  let waiting = "";
  for await (const bytes of reply.body as unknown as AsyncIterable<Uint8Array>) {
    waiting += decoder.decode(bytes, { stream: true });
    const lines = waiting.split(/\r?\n/);
    waiting = lines.pop()!;
    for (const line of lines) if (line.startsWith("data:")) yield line.slice(5).trim();
  }
  if (waiting.startsWith("data:")) yield waiting.slice(5).trim();
}

/** One answer as JSON text. Models that can't be held to the schema are only told about it. */
export async function json(question: Ask, name: string, schema: object, signal?: AbortSignal): Promise<string> {
  const prompt = `${question.prompt}\n\nReply with JSON only, matching this schema:\n${JSON.stringify(schema)}`;
  const held = (await find(question.model))?.schemas;
  const reply = await ask({ ...question, prompt }, held ? { response_format: { type: "json_schema", json_schema: { name, strict: true, schema } } } : {}, signal);
  const body = (await reply.json().catch(() => null)) as Reply | null;
  if (body?.error) throw explain(Number(body.error.code) || 500, body.error);
  const choice = body?.choices?.[0];
  checkEnd(choice?.finish_reason);
  return choice?.message?.content ?? "";
}

/** Throws a CoachError when OpenRouter doesn't accept the key. */
export async function checkKey(key: string): Promise<void> {
  await call("/key", key, { signal: AbortSignal.timeout(15_000) });
}

let kept: { at: number; list: Listed[] } | null = null;

/** Every model that writes text, newest first. Asked for once an hour. */
export async function models(): Promise<Listed[]> {
  if (kept && Date.now() - kept.at < MODELS_MS) return kept.list;
  const reply = await call("/models", process.env.OPENROUTER_API_KEY, { signal: AbortSignal.timeout(20_000) });
  const body = (await reply.json().catch(() => null)) as { data?: unknown } | null;
  if (!Array.isArray(body?.data)) throw new CoachError("OpenRouter's list of models couldn't be read. Try again.");
  kept = { at: Date.now(), list: readModels(body.data, Date.now()) };
  return kept.list;
}

const find = async (id: string) => (await models().catch(() => [])).find((m) => m.id === id);

interface RawModel {
  id: string;
  name?: string;
  created?: number;
  expiration_date?: string | null;
  architecture?: { output_modalities?: string[] };
  pricing?: { prompt?: string; completion?: string };
  top_provider?: { max_completion_tokens?: number | null };
  supported_parameters?: string[];
}

export function readModels(data: RawModel[], now: number): Listed[] {
  return data
    .filter((m) => m?.id && m.id !== AUTO && (m.architecture?.output_modalities ?? ["text"]).includes("text"))
    .filter((m) => !m.expiration_date || !(Date.parse(m.expiration_date) < now))
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0))
    .map((m) => {
      const input = Number(m.pricing?.prompt) * 1e6;
      const output = Number(m.pricing?.completion) * 1e6;
      return {
        id: m.id,
        name: m.name || m.id,
        // Routers have a price of -1.
        price: input >= 0 && output >= 0 ? { input, output } : null,
        maxTokens: m.top_provider?.max_completion_tokens ?? null,
        schemas: m.supported_parameters?.includes("structured_outputs") ?? false,
      };
    });
}
