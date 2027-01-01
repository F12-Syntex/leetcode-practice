import type { Skill } from "./types";

export interface Topic {
  name: string;
  /** Which line of the skill sheet its dot sits on, counted from the left. Chosen so that lines never cross a dot. */
  lane: number;
  /** Positions of the topics this one builds on. */
  after: number[];
  about: string;
  /** LeetCode's tags for it. */
  tags: string[];
}

/** The skill tree, in the order to learn it. */
export const TOPICS: Topic[] = [
  { name: "Hashing", lane: 0, after: [], tags: ["hash-table"], about: "Look something up at once instead of searching the list for it. Most later topics use this." },
  { name: "Two pointers", lane: 2, after: [0], tags: ["two-pointers"], about: "Walk a list from two places at once, so one pass is enough." },
  { name: "Stack", lane: 1, after: [0], tags: ["stack", "monotonic-stack"], about: "Keep the last thing you saw on top, for anything that closes in reverse order." },
  { name: "Sliding window", lane: 3, after: [1], tags: ["sliding-window"], about: "Two pointers around a stretch of the list, growing and shrinking as you go." },
  { name: "Binary search", lane: 4, after: [1], tags: ["binary-search"], about: "Throw away half of what is left on every step." },
  { name: "Linked list", lane: 3, after: [1], tags: ["linked-list"], about: "Follow and rewire links. It gets you ready for trees." },
  { name: "Trees", lane: 4, after: [4, 5], tags: ["binary-tree", "tree", "binary-search-tree", "trie"], about: "Solve the two smaller sides, then join them. This is where recursion starts." },
  { name: "Backtracking", lane: 6, after: [6], tags: ["backtracking"], about: "Try a choice, go on, then take it back and try the next one." },
  { name: "Heap", lane: 5, after: [6], tags: ["heap-priority-queue"], about: "Always have the smallest or largest thing at hand." },
  { name: "Graphs", lane: 7, after: [7], tags: ["graph", "graph-theory", "union-find", "topological-sort", "shortest-path", "breadth-first-search", "depth-first-search"], about: "Trees that can loop, so you keep track of where you have been." },
  { name: "Dynamic programming", lane: 7, after: [7], tags: ["dynamic-programming", "memoization"], about: "Backtracking that remembers answers it already worked out." },
  { name: "Intervals", lane: 6, after: [8], tags: ["line-sweep"], about: "Sort by start, then deal with whatever overlaps." },
  { name: "Greedy", lane: 6, after: [8], tags: ["greedy"], about: "Take the best step now, when you can show it never hurts later." },
];

/** Most telling tag first. "Hash table" sits on half of LeetCode, so it only counts when nothing else does. */
const ORDER = [6, 5, 3, 9, 10, 7, 4, 8, 2, 11, 12, 1, 0];

/** The topic a problem outside the skill tree belongs to. */
export function topicFromTags(skills: Skill[]): string {
  const tags = new Set(skills.map((s) => s.slug));
  const index = ORDER.find((i) => TOPICS[i].tags.some((t) => tags.has(t)));
  return index === undefined ? (skills[0]?.name ?? "Other") : TOPICS[index].name;
}
