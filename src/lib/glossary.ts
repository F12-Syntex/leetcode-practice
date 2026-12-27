import type { Raw } from "./teach/answers";

export interface Word {
  /** Every form of the word, as a regular expression without the word's edges. */
  find: string;
  /** As it is written over its explanation. */
  word: string;
  say: string;
  picture: Raw[];
}

const row = (name: string, data: unknown, more: Raw = {}): Raw => ({ kind: "row", name, data, ...more });
const on = (...at: number[]) => ({ marks: [{ at }] });

/**
 * Words LeetCode uses without saying what they mean, with an example of their own. They say what a word means and
 * never how to solve anything. The AI adds the ones that belong to a single problem.
 */
export const WORDS: Word[] = [
  { word: "Anagram", find: "anagrams?", say: "Two words are anagrams when one is the other with its letters in a different order. Every letter is used exactly as often in both.", picture: [row("listen", "listen"), row("an anagram of it", "silent"), row("not one, because of the d", "listed", { marks: [{ at: 5, tone: "bad" }] })] },
  { word: "Palindrome", find: "palindrom(?:es?|ic)", say: "A palindrome reads the same forwards and backwards.", picture: [row("a palindrome", "level"), row("not a palindrome", "lever")] },
  { word: "Subsequence", find: "subsequences?", say: "What is left after taking out any items you like and keeping the rest in order. There can be gaps.", picture: [row("“ace” is a subsequence of “abcde”", "abcde", on(0, 2, 4))] },
  { word: "Substring", find: "substrings?", say: "A stretch of a string without gaps.", picture: [row("“bcd” is a substring of “abcde”", "abcde", on(1, 2, 3))] },
  { word: "Subarray", find: "subarrays?", say: "A stretch of an array without gaps.", picture: [row("[2, 9, 4] is a subarray", [7, 2, 9, 4, 1], on(1, 2, 3))] },
  { word: "Subset", find: "subsets?|power set", say: "Any choice of items from a group. Taking none of them counts too, and so does taking all.", picture: [row("[1, 3] is a subset of [1, 2, 3]", [1, 2, 3], on(0, 2))] },
  { word: "Permutation", find: "permutations?", say: "The same items in some order. Every different order is another permutation.", picture: [{ kind: "grid", name: "every permutation of 1, 2, 3", data: [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]] }] },
  { word: "Combination", find: "combinations?", say: "A choice of items where the order doesn't matter, so [1, 2] and [2, 1] are the same one.", picture: [{ kind: "grid", name: "every pair from 1, 2, 3", data: [[1, 2], [1, 3], [2, 3]] }] },
  { word: "Prefix", find: "prefix(?:es)?", say: "The start of something, up to any point.", picture: [row("“fl” is a prefix of “flower”", "flower", on(0, 1))] },
  { word: "Suffix", find: "suffix(?:es)?", say: "The end of something, from any point on.", picture: [row("“er” is a suffix of “flower”", "flower", on(4, 5))] },
  { word: "Contiguous", find: "contiguous", say: "Side by side, without gaps.", picture: [row("contiguous", [7, 2, 9, 4], on(1, 2)), row("not contiguous", [7, 2, 9, 4], on(0, 2))] },
  { word: "Adjacent", find: "adjacent", say: "Right next to each other.", picture: [row("2 and 9 are adjacent", [7, 2, 9, 4], on(1, 2))] },
  { word: "In place", find: "in[- ]place", say: "Change the list you were given, instead of making a new one and returning that.", picture: [row("the list you get", [3, 1, 2]), row("the same list, afterwards", [1, 2, 3])] },
  { word: "Distinct", find: "distinct", say: "All different, so nothing appears twice.", picture: [row("distinct", [4, 1, 7]), row("not distinct", [4, 1, 4], { marks: [{ at: [0, 2], tone: "bad" }] })] },
  { word: "Non-decreasing", find: "non-decreasing", say: "Never going down. Two equal numbers in a row are fine.", picture: [row("non-decreasing", [1, 2, 2, 5])] },
  { word: "Strictly increasing", find: "strictly increasing", say: "Each number is larger than the one before. Two equal ones in a row aren't allowed.", picture: [row("strictly increasing", [1, 2, 5]), row("not strictly", [1, 2, 2], { marks: [{ at: [1, 2], tone: "bad" }] })] },
  { word: "Lexicographic order", find: "lexicographic(?:al|ally)?(?: order)?", say: "In the order of a dictionary: compare the first letters, and only look at the next ones when those are the same.", picture: [row("in this order", ["abc", "abd", "b"])] },
  { word: "Binary search tree", find: "binary search trees?|BST", say: "A tree where everything on the left of a node is smaller than it, and everything on the right is larger.", picture: [{ kind: "tree", name: "smaller left, larger right", data: [5, 3, 8, 1, 4, 7, 9] }] },
  { word: "Binary tree", find: "binary trees?", say: "Nodes joined from the top down, where each one has at most two below it: a left and a right.", picture: [{ kind: "tree", name: "a binary tree", data: [1, 2, 3, 4, 5] }] },
  { word: "Subtree", find: "subtrees?", say: "A node together with everything below it.", picture: [{ kind: "tree", name: "the subtree of 2", data: [1, 2, 3, 4, 5], marks: [{ at: [2, 4, 5] }] }] },
  { word: "Leaf", find: "leaf nodes?|leaf|leaves", say: "A node with nothing below it.", picture: [{ kind: "tree", name: "the leaves", data: [1, 2, 3, 4, 5], marks: [{ at: [4, 5, 3] }] }] },
  { word: "Ancestor", find: "ancestors?", say: "Any node on the way up from a node to the top of the tree.", picture: [{ kind: "tree", name: "the ancestors of 5", data: [1, 2, 3, 4, 5], marks: [{ at: [1, 2] }], pointers: [{ at: 5, label: "5" }] }] },
  { word: "Linked list", find: "(?:singly[- ])?linked lists?", say: "Items where each one knows only which comes next. You start at the first and follow the links.", picture: [{ kind: "list", name: "a linked list", data: [1, 2, 3], pointers: [{ at: 0, label: "head" }] }] },
  { word: "Directed graph", find: "directed graph", say: "Points joined by arrows that go one way only.", picture: [{ kind: "graph", name: "a directed graph", data: { a: ["b"], b: ["c"], c: [] }, directed: true }] },
  { word: "Prerequisite", find: "prerequisites?", say: "Something that has to be done first.", picture: [{ kind: "graph", name: "a is a prerequisite of b", data: { a: ["b"], b: [] }, directed: true }] },
  { word: "Overlapping", find: "overlapping|overlaps?", say: "Two ranges overlap when they have some part in common.", picture: [{ kind: "spans", name: "the first two overlap", data: [[1, 4], [3, 6], [8, 9]], marks: [{ at: [0, 1] }] }] },
  { word: "Parentheses", find: "parentheses", say: "Round brackets, ( and ). LeetCode often means [ ] and { } too.", picture: [row("each one closed", "(())"), row("one left open", "(()", { marks: [{ at: 0, tone: "bad" }] })] },
  { word: "Median", find: "median", say: "The number in the middle once they are in order. With an even number of them, it is halfway between the middle two.", picture: [row("the median is 5", [1, 5, 9], on(1))] },
  { word: "Rotated", find: "rotated", say: "Items taken from one end and put back at the other, in the same order.", picture: [row("before", [1, 2, 3, 4, 5]), row("rotated by 2", [4, 5, 1, 2, 3], on(0, 1))] },
  { word: "Transpose", find: "transpose", say: "Turn the rows of a grid into its columns.", picture: [{ kind: "grid", name: "before", data: [[1, 2], [3, 4]] }, { kind: "grid", name: "transposed", data: [[1, 3], [2, 4]] }] },
];

/** The words that need explaining in a text. */
export const wordsIn = (text: string) => WORDS.filter((w) => new RegExp(edges(w.find), "i").test(text));
/** Only whole words, so "leaf" isn't found in "leaflet". */
export const edges = (find: string) => `(?<![\\w-])(?:${find})(?![\\w-])`;
