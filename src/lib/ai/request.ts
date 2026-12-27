import { AUTO, isModelId } from "./models";
import { HELP_KINDS, type CodeContext, type HelpKind, type HelpRequest } from "./help";

const MAX = 100_000;
const FIELDS = ["title", "difficulty", "topic", "text", "lang", "code", "verdict"] as const;

export function parseContext(value: unknown): CodeContext | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!FIELDS.every((k) => typeof v[k] === "string" && v[k].length <= MAX)) return null;
  return Object.fromEntries(FIELDS.map((k) => [k, v[k]])) as unknown as CodeContext;
}

export function parseHelp(value: unknown): HelpRequest | null {
  const context = parseContext(value);
  const { kind, line, about } = (value ?? {}) as Record<string, unknown>;
  if (!context || !HELP_KINDS.includes(kind as HelpKind) || !Number.isInteger(line)) return null;
  if (typeof about !== "string" || about.length > MAX) return null;
  return { ...context, kind: kind as HelpKind, line: line as number, about };
}

export const parseModel = (value: unknown): string => {
  const model = (value as { model?: unknown } | null)?.model;
  return isModelId(model) ? model : AUTO;
};
