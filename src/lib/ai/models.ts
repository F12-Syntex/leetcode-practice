/** Lets OpenRouter pick a model for each question. Used until another one is chosen. */
export const AUTO = "openrouter/auto";

export interface Model {
  id: string;
  name: string;
  /** Dollars for a million tokens in and out. Null when it depends on the question. */
  price: { input: number; output: number } | null;
}

export const isModelId = (value: unknown): value is string => typeof value === "string" && /^[~\w][\w.:/~-]{0,149}$/.test(value);

const dollars = (n: number) => (n >= 0.1 || n === 0 ? `$${Number(n.toFixed(2))}` : `$${Number(n.toPrecision(2))}`);

export function priceOf({ price }: Model): string {
  if (!price) return "Price varies";
  if (!price.input && !price.output) return "Free";
  return `${dollars(price.input)} in, ${dollars(price.output)} out`;
}
