const log = (n: number) => Math.max(1, Math.log2(n));
const KNOWN: [RegExp, (n: number) => number][] = [
  [/^1$/, () => 1],
  [/^logn$/, log],
  [/^(√n|sqrt\(?n\)?)$/, Math.sqrt],
  [/^n$/, (n) => n],
  [/^nlogn$/, (n) => n * log(n)],
  [/^n(log\^?2n|\(logn\)\^2)$/, (n) => n * log(n) ** 2],
  [/^n(\^2|²|n)$/, (n) => n ** 2],
  [/^n\^2logn$|^n²logn$/, (n) => n ** 2 * log(n)],
  [/^n(\^3|³|nn)$/, (n) => n ** 3],
  [/^2\^n$|^2ⁿ$/, (n) => 2 ** n],
  [/^n2\^n$/, (n) => n * 2 ** n],
  [/^n!$/, (n) => Array.from({ length: Math.min(n, 170) }, (_, i) => i + 1).reduce((a, b) => a * b, 1)],
];

/** Roughly how many steps a time like `O(n log n)` means. Null for one with more than n in it. */
export function stepsFor(time: string, n: number): number | null {
  const inside = /O\((.*)\)/i.exec(time)?.[1] ?? time;
  const key = inside.toLowerCase().replace(/[\s·×*]|<\/?sup>/g, "");
  return KNOWN.find(([r]) => r.test(key))?.[1](n) ?? null;
}

/** A number people can take in: 43, 5,000, 12 million, or "more than a trillion". */
export function about(n: number): string {
  if (n >= 1e12) return "more than a trillion";
  if (n >= 1e9) return `${Math.round(n / 1e8) / 10} billion`;
  if (n >= 1e6) return `${Math.round(n / 1e5) / 10} million`;
  return Math.round(n).toLocaleString("en-GB");
}
