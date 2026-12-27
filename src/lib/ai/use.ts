/** What one answer took, as OpenRouter reports it. */
export interface Use {
  tokens: number;
  /** In dollars. */
  cost: number;
}

/** What the AI has taken this month. */
export interface MonthUse extends Use {
  /** Such as "2026-12". */
  month: string;
  answers: number;
}

const monthOf = (now: number) => new Date(now).toLocaleDateString("sv").slice(0, 7);

export const thisMonth = (kept: MonthUse | null | undefined, now: number): MonthUse => (kept?.month === monthOf(now) ? kept : { month: monthOf(now), answers: 0, tokens: 0, cost: 0 });

export function addUse(kept: MonthUse | null | undefined, { tokens, cost }: Use, now: number): MonthUse {
  const all = thisMonth(kept, now);
  return { ...all, answers: all.answers + 1, tokens: all.tokens + tokens, cost: all.cost + cost };
}

export function costText(cost: number): string {
  if (cost === 0) return "nothing";
  return cost < 0.01 ? "less than $0.01" : `$${cost.toFixed(2)}`;
}
