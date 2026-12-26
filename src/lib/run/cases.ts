import { htmlToText } from "../html";
import type { Case, Signature } from "../types";

type Json = Record<string, unknown>;
const text = (v: unknown) => (typeof v === "string" ? v : "");

/** Reads LeetCode's description of the function. Null when JavaScript can't be run here for it. */
export function parseSignature(metaData: string): Signature | null {
  let meta: Json;
  try {
    meta = JSON.parse(metaData);
  } catch {
    return null;
  }
  // "manual" problems need a judge of their own, for example to build a list with a loop in it.
  if (!meta || meta.manual === true) return null;
  if (text(meta.classname)) {
    return { name: text(meta.classname), params: [], returns: "", isClass: true };
  }
  const params = (Array.isArray(meta.params) ? (meta.params as Json[]) : []).map((p) => ({
    name: text(p.name),
    type: text(p.type),
  }));
  const returns = text((meta.return as Json | undefined)?.type) || "void";
  if (!text(meta.name) || !params.length) return null;
  if (![returns, ...params.map((p) => p.type)].every(isSupported)) return null;
  return { name: text(meta.name), params, returns, isClass: false };
}

function isSupported(type: string): boolean {
  const list = /^list<(.+)>$/.exec(type);
  if (list) return isSupported(list[1]);
  return /^(integer|long|double|string|character|boolean|TreeNode|ListNode|void)(\[\])*$/.test(type);
}

/** Splits LeetCode's example input into cases and finds each answer in the problem text. */
export function parseCases(exampleTests: string, content: string, signature: Signature | null): Case[] {
  const lines = exampleTests.split("\n").map((l) => l.trim());
  while (lines.at(-1) === "") lines.pop();
  if (!lines.length) return [];

  const answers = [...htmlToText(content).matchAll(/^\s*Output:?[ \t]*\n?[ \t]*(\S[^\n]*)/gm)].map((m) => m[1].trim());
  const size = signature ? (signature.isClass ? 2 : signature.params.length) : lines.length / (answers.length || 1);
  if (!Number.isInteger(size) || lines.length % size !== 0) return [{ input: lines.join("\n"), expected: null }];

  const cases: Case[] = [];
  for (let i = 0; i < lines.length; i += size) cases.push({ input: lines.slice(i, i + size).join("\n"), expected: null });
  if (answers.length === cases.length) cases.forEach((c, i) => (c.expected = answers[i]));
  return cases;
}

/** Whether the problem says so itself. LeetCode has the last word, this only decides the check done here. */
export const acceptsAnyOrder = (content: string) => /\bany order\b/i.test(htmlToText(content));

/** Compares two answers written as JSON. Null when either can't be read. */
export function sameAnswer(got: string, expected: string | null, anyOrder: boolean): boolean | null {
  if (expected === null) return null;
  if (got === expected) return true;
  let a: unknown, b: unknown;
  try {
    b = JSON.parse(expected);
  } catch {
    return null;
  }
  try {
    a = JSON.parse(got);
  } catch {
    return false;
  }
  return same(a, b) || (anyOrder && same(sorted(a), sorted(b)));
}

function same(a: unknown, b: unknown): boolean {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= 1e-5;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  return a === b;
}

function sorted(v: unknown): unknown {
  if (!Array.isArray(v)) return v;
  const key = (x: unknown) => JSON.stringify(x);
  return v.map(sorted).sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/** The input as people read it: `piles = [3,6,7,11], h = 8`. */
export function describeInput(input: string, signature: Signature | null): string {
  const lines = input.split("\n").map((l) => l.replace(/,(?=\S)/g, ", "));
  if (!signature || signature.isClass) return lines.join("\n");
  return lines.map((l, i) => `${signature.params[i]?.name ?? i} = ${l}`).join(", ");
}
