import { reason } from "./refresh";
import { topicOf, type Library } from "./library";
import { ROADMAP, type Listed } from "./roadmap";
import { slugFromLink } from "./format";
import type { Difficulty, ProblemSummary } from "./types";

/** A line in a list of problems to start or open. */
export interface Pick {
  slug: string;
  number: string;
  title: string;
  /** Null for a link we haven't looked up yet. */
  difficulty: Difficulty | null;
  topic: string;
  started: boolean;
  paid?: boolean;
  /** Why it is the next one. */
  why?: string;
}

export interface PickGroup {
  label: string;
  items: Pick[];
}

const fresh = (p: Listed): Pick => ({ ...p, started: false });
const titled = (slug: string) => slug.split("-").map((w) => w[0]?.toUpperCase() + w.slice(1)).join(" ");

/** What to suggest for a new problem: the next in the skill tree, then weak topics, then the rest. */
export function suggest(library: Library, typed: string): PickGroup[] {
  const q = typed.trim().toLowerCase();
  const link = slugFromLink(q);
  const rank = (p: { number: string; title: string }) => (p.number === q ? 0 : p.title.toLowerCase().startsWith(q) ? 1 : 2);
  const matches = (p: { slug: string; number: string; title: string }) =>
    link ? p.slug === link : !q || `${p.number} ${p.title}`.toLowerCase().includes(q);

  const found = ROADMAP.filter((p) => !library.bySlug.has(p.slug) && matches(p)).map(fresh);
  if (q) found.sort((a, b) => rank(a) - rank(b));
  const own = q
    ? library.rows.filter(matches).sort((a, b) => rank(a) - rank(b)).slice(0, 5).map((r): Pick => ({ ...r, started: true }))
    : [];

  if (link && !found.length && !own.length) {
    return [{ label: "From your link", items: [{ slug: link, number: "", title: titled(link), difficulty: null, topic: "", started: false }] }];
  }

  if (q) {
    const groups = [
      { label: "New to you", items: found },
      { label: "Already in your problems", items: own },
    ].filter((g) => g.items.length);
    // The best match goes first even when it is one you've already started.
    return groups.sort((a, b) => rank(a.items[0]) - rank(b.items[0]));
  }

  // The next one can be a problem to do again, which isn't among the new ones.
  const next = library.next ? [{ ...library.next, started: library.bySlug.has(library.next.slug), why: reason(library.next) }] : [];
  const weak = found.filter((p) => p.slug !== library.next?.slug && library.weak.includes(p.topic));
  const rest = found.filter((p) => p.slug !== library.next?.slug && !weak.includes(p));
  return [
    { label: "Next in your skill tree", items: next },
    { label: "Your weakest topics", items: weak },
    { label: "Everything else", items: rest },
  ].filter((g) => g.items.length);
}

export const fromSummary = (p: ProblemSummary, library: Library): Pick => ({
  slug: p.slug,
  number: p.number,
  title: p.title,
  difficulty: p.difficulty,
  topic: topicOf(p),
  started: library.bySlug.has(p.slug),
  paid: p.paidOnly,
});

/** The row that asks LeetCode. Nothing is sent there until it is pressed. */
export const ASK: Pick = { slug: "?", number: "", title: "", difficulty: null, topic: "", started: false };
