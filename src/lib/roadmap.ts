import type { Difficulty } from "./types";

export interface Listed {
  number: string;
  slug: string;
  title: string;
  difficulty: Difficulty;
  topic: string;
}

const LIST: Record<string, [number: string, slug: string, title: string, difficulty: Difficulty][]> = {
  Hashing: [
    ["217", "contains-duplicate", "Contains Duplicate", "Easy"],
    ["242", "valid-anagram", "Valid Anagram", "Easy"],
    ["1", "two-sum", "Two Sum", "Easy"],
    ["49", "group-anagrams", "Group Anagrams", "Medium"],
    ["347", "top-k-frequent-elements", "Top K Frequent Elements", "Medium"],
    ["238", "product-of-array-except-self", "Product of Array Except Self", "Medium"],
  ],
  "Two pointers": [
    ["125", "valid-palindrome", "Valid Palindrome", "Easy"],
    ["283", "move-zeroes", "Move Zeroes", "Easy"],
    ["167", "two-sum-ii-input-array-is-sorted", "Two Sum II - Input Array Is Sorted", "Medium"],
    ["15", "3sum", "3Sum", "Medium"],
    ["11", "container-with-most-water", "Container With Most Water", "Medium"],
    ["42", "trapping-rain-water", "Trapping Rain Water", "Hard"],
  ],
  Stack: [
    ["20", "valid-parentheses", "Valid Parentheses", "Easy"],
    ["155", "min-stack", "Min Stack", "Medium"],
    ["150", "evaluate-reverse-polish-notation", "Evaluate Reverse Polish Notation", "Medium"],
    ["739", "daily-temperatures", "Daily Temperatures", "Medium"],
    ["853", "car-fleet", "Car Fleet", "Medium"],
    ["84", "largest-rectangle-in-histogram", "Largest Rectangle in Histogram", "Hard"],
  ],
  "Sliding window": [
    ["121", "best-time-to-buy-and-sell-stock", "Best Time to Buy and Sell Stock", "Easy"],
    ["3", "longest-substring-without-repeating-characters", "Longest Substring Without Repeating Characters", "Medium"],
    ["424", "longest-repeating-character-replacement", "Longest Repeating Character Replacement", "Medium"],
    ["567", "permutation-in-string", "Permutation in String", "Medium"],
    ["76", "minimum-window-substring", "Minimum Window Substring", "Hard"],
  ],
  "Binary search": [
    ["704", "binary-search", "Binary Search", "Easy"],
    ["74", "search-a-2d-matrix", "Search a 2D Matrix", "Medium"],
    ["875", "koko-eating-bananas", "Koko Eating Bananas", "Medium"],
    ["153", "find-minimum-in-rotated-sorted-array", "Find Minimum in Rotated Sorted Array", "Medium"],
    ["33", "search-in-rotated-sorted-array", "Search in Rotated Sorted Array", "Medium"],
  ],
  "Linked list": [
    ["206", "reverse-linked-list", "Reverse Linked List", "Easy"],
    ["21", "merge-two-sorted-lists", "Merge Two Sorted Lists", "Easy"],
    ["141", "linked-list-cycle", "Linked List Cycle", "Easy"],
    ["19", "remove-nth-node-from-end-of-list", "Remove Nth Node From End of List", "Medium"],
    ["143", "reorder-list", "Reorder List", "Medium"],
    ["146", "lru-cache", "LRU Cache", "Medium"],
  ],
  Trees: [
    ["226", "invert-binary-tree", "Invert Binary Tree", "Easy"],
    ["104", "maximum-depth-of-binary-tree", "Maximum Depth of Binary Tree", "Easy"],
    ["543", "diameter-of-binary-tree", "Diameter of Binary Tree", "Easy"],
    ["102", "binary-tree-level-order-traversal", "Binary Tree Level Order Traversal", "Medium"],
    ["98", "validate-binary-search-tree", "Validate Binary Search Tree", "Medium"],
    ["230", "kth-smallest-element-in-a-bst", "Kth Smallest Element in a BST", "Medium"],
  ],
  Backtracking: [
    ["78", "subsets", "Subsets", "Medium"],
    ["39", "combination-sum", "Combination Sum", "Medium"],
    ["46", "permutations", "Permutations", "Medium"],
    ["17", "letter-combinations-of-a-phone-number", "Letter Combinations of a Phone Number", "Medium"],
    ["79", "word-search", "Word Search", "Medium"],
  ],
  Heap: [
    ["703", "kth-largest-element-in-a-stream", "Kth Largest Element in a Stream", "Easy"],
    ["1046", "last-stone-weight", "Last Stone Weight", "Easy"],
    ["215", "kth-largest-element-in-an-array", "Kth Largest Element in an Array", "Medium"],
    ["973", "k-closest-points-to-origin", "K Closest Points to Origin", "Medium"],
    ["621", "task-scheduler", "Task Scheduler", "Medium"],
    ["295", "find-median-from-data-stream", "Find Median from Data Stream", "Hard"],
  ],
  Graphs: [
    ["200", "number-of-islands", "Number of Islands", "Medium"],
    ["695", "max-area-of-island", "Max Area of Island", "Medium"],
    ["133", "clone-graph", "Clone Graph", "Medium"],
    ["994", "rotting-oranges", "Rotting Oranges", "Medium"],
    ["207", "course-schedule", "Course Schedule", "Medium"],
    ["210", "course-schedule-ii", "Course Schedule II", "Medium"],
  ],
  "Dynamic programming": [
    ["70", "climbing-stairs", "Climbing Stairs", "Easy"],
    ["198", "house-robber", "House Robber", "Medium"],
    ["213", "house-robber-ii", "House Robber II", "Medium"],
    ["322", "coin-change", "Coin Change", "Medium"],
    ["300", "longest-increasing-subsequence", "Longest Increasing Subsequence", "Medium"],
    ["1143", "longest-common-subsequence", "Longest Common Subsequence", "Medium"],
  ],
  Intervals: [
    ["56", "merge-intervals", "Merge Intervals", "Medium"],
    ["57", "insert-interval", "Insert Interval", "Medium"],
    ["435", "non-overlapping-intervals", "Non-overlapping Intervals", "Medium"],
    ["452", "minimum-number-of-arrows-to-burst-balloons", "Minimum Number of Arrows to Burst Balloons", "Medium"],
  ],
  Greedy: [
    ["53", "maximum-subarray", "Maximum Subarray", "Medium"],
    ["55", "jump-game", "Jump Game", "Medium"],
    ["45", "jump-game-ii", "Jump Game II", "Medium"],
    ["134", "gas-station", "Gas Station", "Medium"],
    ["763", "partition-labels", "Partition Labels", "Medium"],
  ],
};

/** The problems of the skill tree, in the order to solve them. */
export const ROADMAP: Listed[] = Object.entries(LIST).flatMap(([topic, problems]) =>
  problems.map(([number, slug, title, difficulty]) => ({ number, slug, title, difficulty, topic })),
);

export const LISTED = new Map(ROADMAP.map((p) => [p.slug, p]));
