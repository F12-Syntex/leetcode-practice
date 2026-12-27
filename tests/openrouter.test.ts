import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { coach } from "@/lib/ai/coach";
import type { HelpRequest } from "@/lib/ai/help";
import { AUTO, isModelId, priceOf } from "@/lib/ai/models";
import { readModels } from "@/lib/ai/openrouter";
import { addUse, costText, thisMonth } from "@/lib/ai/use";
import { withValue } from "@/lib/server/env-file";

const help: HelpRequest = { kind: "note", about: "", redo: "", title: "T", difficulty: "Easy", topic: "Stack", text: "", lang: "Python3", code: "a = 1", verdict: "" };
const sent: { url: string; body: Record<string, unknown> }[] = [];
let answer: () => Response;

beforeEach(() => {
  sent.length = 0;
  vi.stubEnv("OPENROUTER_API_KEY", "sk-or-test");
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/models")) return Response.json({ data: [{ id: "a/holds", pricing: {}, supported_parameters: ["structured_outputs"], top_provider: { max_completion_tokens: 4000 } }] });
    sent.push({ url, body: JSON.parse(init.body as string) });
    return answer();
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** A reply cut into odd pieces, the way a network does it. */
const sse = (...lines: string[]) => () => {
  const bytes = new TextEncoder().encode(lines.map((l) => `${l}\n\n`).join(""));
  return new Response(
    new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += 7) c.enqueue(bytes.slice(i, i + 7));
        c.close();
      },
    }),
  );
};
const piece = (content: string, finish_reason: string | null = null) => `data: ${JSON.stringify({ choices: [{ delta: { content }, finish_reason }] })}`;
const failure = (status: number, metadata?: object) => () => Response.json({ error: { code: status, message: "x", metadata } }, { status });
const read = async (model = AUTO) => {
  let text = "";
  for await (const t of coach(help, model)) text += t;
  return text;
};

it("puts the pieces of a stream together", async () => {
  answer = sse(": OPENROUTER PROCESSING", piece("Use é "), piece("a map."), piece("", "stop"), "data: [DONE]");
  expect(await read("a/holds")).toBe("Use é a map.");
  expect(sent[0].body).toMatchObject({ model: "a/holds", stream: true, max_tokens: 4000 });
});

it("passes on what an answer cost", async () => {
  answer = sse(piece("Hi"), piece("", "stop"), `data: ${JSON.stringify({ choices: [], usage: { total_tokens: 194, cost: 0.02 } })}`, "data: [DONE]");
  const uses: object[] = [];
  for await (const text of coach(help, AUTO, undefined, (use) => uses.push(use))) expect(text).toBe("Hi");
  expect(uses).toEqual([{ tokens: 194, cost: 0.02 }]);
});

it("adds up a month, then starts again", () => {
  const [dec, jan] = [new Date(2026, 11, 27).getTime(), new Date(2027, 0, 1).getTime()];
  const kept = addUse(addUse(null, { tokens: 10, cost: 0.001 }, dec), { tokens: 5, cost: 0.02 }, dec);
  expect(kept).toMatchObject({ month: "2026-12", answers: 2, tokens: 15 });
  expect([costText(kept.cost), costText(0.001), costText(0)]).toEqual(["$0.02", "less than $0.01", "nothing"]);
  expect(thisMonth(kept, jan)).toEqual({ month: "2027-01", answers: 0, tokens: 0, cost: 0 });
});

it("fails when the stream breaks, stops early or is empty", async () => {
  answer = sse(piece("Half"), `data: ${JSON.stringify({ error: { code: 429 }, choices: [{ delta: { content: "" }, finish_reason: "error" }] })}`);
  await expect(read()).rejects.toThrow("busy");
  answer = sse(piece("Half"));
  await expect(read()).rejects.toThrow("stopped halfway");
  answer = sse(piece("Half", "length"), "data: [DONE]");
  await expect(read()).rejects.toThrow("cut short");
  answer = sse(piece("", "stop"), "data: [DONE]");
  await expect(read()).rejects.toThrow("sent back nothing");
});

it.each([
  [401, undefined, "didn't accept your key"],
  [402, undefined, "credit has run out"],
  [403, { error_type: "refusal" }, "declined"],
  [404, undefined, "isn't available"],
  [400, undefined, "couldn't take"],
  [503, undefined, "isn't answering"],
])("explains a %s", async (status, metadata, words) => {
  answer = failure(status, metadata);
  await expect(read()).rejects.toThrow(words);
});

it("says so when there is no key", async () => {
  vi.stubEnv("OPENROUTER_API_KEY", "");
  await expect(read()).rejects.toThrow("Add your OpenRouter key");
});

it("lists models that write text, newest first, with their price", () => {
  const list = readModels(
    [
      { id: "a/old", name: "Old", created: 1, pricing: { prompt: "0.000003", completion: "0.000015" } },
      { id: "a/draws", created: 9, architecture: { output_modalities: ["image"] } },
      { id: "a/gone", created: 9, expiration_date: "2020-01-01" },
      { id: AUTO, created: 9, pricing: { prompt: "-1", completion: "-1" } },
      { id: "a/router", created: 3, pricing: { prompt: "-1", completion: "-1" } },
      { id: "a/free", created: 2, pricing: { prompt: "0", completion: "0" } },
      { id: "a/cheap", created: 0, pricing: { prompt: "0.00000004", completion: "0.0000001" } },
    ],
    Date.UTC(2026, 11, 27),
  );
  expect(list.map((m) => [m.id, priceOf(m)])).toEqual([
    ["a/router", "Price varies"],
    ["a/free", "Free"],
    ["a/old", "$3 in, $15 out"],
    ["a/cheap", "$0.04 in, $0.1 out"],
  ]);
});

it("knows a model id from anything else", () => {
  expect(["~anthropic/claude-sonnet-latest", "a/b:free", AUTO].every(isModelId)).toBe(true);
  expect(["", "a b", 3, null].some(isModelId)).toBe(false);
});

it("changes one line of the env file and keeps the rest", () => {
  const file = "# mine\nOTHER=1\nOPENROUTER_API_KEY=old\n\n";
  expect(withValue(file, "OPENROUTER_API_KEY", "new")).toBe("# mine\nOTHER=1\nOPENROUTER_API_KEY=new\n");
  expect(withValue(file, "OPENROUTER_API_KEY", "")).toBe("# mine\nOTHER=1\n");
  expect(withValue("", "OPENROUTER_API_KEY", "new")).toBe("OPENROUTER_API_KEY=new\n");
});
