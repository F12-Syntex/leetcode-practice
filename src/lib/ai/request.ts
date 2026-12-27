import { AUTO, isModelId } from "./models";
import { HELP_KINDS, type HelpKind, type HelpRequest } from "./help";

const MAX = 100_000;
const FIELDS = ["title", "difficulty", "topic", "text", "lang", "code", "verdict", "about", "redo"] as const;

export function parseHelp(value: unknown): HelpRequest | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!HELP_KINDS.includes(v.kind as HelpKind)) return null;
  if (!FIELDS.every((k) => typeof v[k] === "string" && v[k].length <= MAX)) return null;
  return { ...Object.fromEntries(FIELDS.map((k) => [k, v[k]])), kind: v.kind } as unknown as HelpRequest;
}

export const parseModel = (value: unknown): string => {
  const model = (value as { model?: unknown } | null)?.model;
  return isModelId(model) ? model : AUTO;
};
