import type { Skill } from "./types";

export interface Topic {
  name: string;
  /** Column and row on the skill map's grid. */
  x: number;
  y: number;
  /** Positions of the topics this one builds on. */
  after: number[];
  about: string;
  /** LeetCode's tags for it. */
  tags: string[];
}

/** The skill tree, in the order to learn it. */
export const TOPICS: Topic[] = [
  { name: "Hashing", x: 0, y: 9, after: [], tags: ["hash-table"], about: "Look something up at once instead of searching the list for it. Most later topics use this." },
  { name: "Two pointers", x: 7, y: 9, after: [0], tags: ["two-pointers"], about: "Walk a list from two places at once, so one pass is enough." },
  { name: "Stack", x: 7, y: 15, after: [0], tags: ["stack", "monotonic-stack"], about: "Keep the last thing you saw on top, for anything that closes in reverse order." },
  { name: "Sliding window", x: 14, y: 3, after: [1], tags: ["sliding-window"], about: "Two pointers around a stretch of the list, growing and shrinking as you go." },
  { name: "Binary search", x: 14, y: 9, after: [1], tags: ["binary-search"], about: "Throw away half of what is left on every step." },
  { name: "Linked list", x: 14, y: 15, after: [1], tags: ["linked-list"], about: "Follow and rewire links. It gets you ready for trees." },
  { name: "Trees", x: 21, y: 9, after: [4, 5], tags: ["binary-tree", "tree", "binary-search-tree", "trie"], about: "Solve the two smaller sides, then join them. This is where recursion starts." },
  { name: "Backtracking", x: 28, y: 3, after: [6], tags: ["backtracking"], about: "Try a choice, go on, then take it back and try the next one." },
  { name: "Heap", x: 28, y: 15, after: [6], tags: ["heap-priority-queue"], about: "Always have the smallest or largest thing at hand." },
  { name: "Graphs", x: 35, y: 0, after: [7], tags: ["graph", "graph-theory", "union-find", "topological-sort", "shortest-path", "breadth-first-search", "depth-first-search"], about: "Trees that can loop, so you keep track of where you have been." },
  { name: "Dynamic programming", x: 35, y: 6, after: [7], tags: ["dynamic-programming", "memoization"], about: "Backtracking that remembers answers it already worked out." },
  { name: "Intervals", x: 35, y: 12, after: [8], tags: ["line-sweep"], about: "Sort by start, then deal with whatever overlaps." },
  { name: "Greedy", x: 35, y: 18, after: [8], tags: ["greedy"], about: "Take the best step now, when you can show it never hurts later." },
];

/** Most telling tag first. "Hash table" sits on half of LeetCode, so it only counts when nothing else does. */
const ORDER = [6, 5, 3, 9, 10, 7, 4, 8, 2, 11, 12, 1, 0];

/** The topic a problem outside the skill tree belongs to. */
export function topicFromTags(skills: Skill[]): string {
  const tags = new Set(skills.map((s) => s.slug));
  const index = ORDER.find((i) => TOPICS[i].tags.some((t) => tags.has(t)));
  return index === undefined ? (skills[0]?.name ?? "Other") : TOPICS[index].name;
}
