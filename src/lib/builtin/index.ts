import { LISTED } from "../roadmap";
import type { Problem, Signature } from "../types";

/** A short copy of a problem, written for this app, so it works without reaching LeetCode. */
interface BuiltIn {
  slug: string;
  fn: string;
  params: Record<string, string>;
  returns: string;
  anyOrder?: boolean;
  text: string;
  /** The inputs, then the answer, each as JSON. */
  cases: string[][];
  /** From a nudge to nearly there. */
  hints: string[];
  how: string;
  cost: string;
}

const PROBLEMS: BuiltIn[] = [
  {
    slug: "koko-eating-bananas",
    fn: "minEatingSpeed",
    params: { piles: "integer[]", h: "integer" },
    returns: "integer",
    text: "There are n piles of bananas, and the guards come back in h hours. Each hour Koko picks one pile and eats up to k bananas from it. If the pile has fewer than k, she finishes it and stops for that hour. Return the smallest whole number k that lets her eat everything in time.",
    cases: [
      ["[3,6,7,11]", "8", "4"],
      ["[30,11,23,4,20]", "5", "30"],
      ["[30,11,23,4,20]", "6", "23"],
      ["[3]", "3", "1"],
    ],
    hints: [
      "Can you check a single speed? Add up the hours each pile needs, rounded up.",
      "The slowest speed worth trying is 1 and the fastest is the largest pile.",
      "Once a speed works, every faster one works too, so halve the range each time.",
    ],
    how: "You search between the slowest and fastest speed. Each round checks the middle one and throws away half of what is left.",
    cost: "O(n log m), where m is the largest pile. About 30 rounds even for a billion bananas.",
  },
  {
    slug: "coin-change",
    fn: "coinChange",
    params: { coins: "integer[]", amount: "integer" },
    returns: "integer",
    text: "You have coins of different values and as many of each as you like. Return the fewest coins that add up to amount, or -1 if it cannot be done.",
    cases: [
      ["[1,2,5]", "11", "3"],
      ["[2]", "3", "-1"],
      ["[1]", "0", "0"],
      ["[1,3,4]", "6", "2"],
    ],
    hints: [
      "Work out the answer for every smaller amount first.",
      "The best for an amount is one more than the best for that amount minus some coin.",
      "Start every amount at infinity, and amount 0 at 0.",
    ],
    how: "You fill a list of the fewest coins for each amount from 0 up, and each entry reuses the ones before it.",
    cost: "O(amount × coins) time, and one number per amount in memory.",
  },
  {
    slug: "course-schedule",
    fn: "canFinish",
    params: { numCourses: "integer", prerequisites: "integer[][]" },
    returns: "boolean",
    text: "There are numCourses courses. A pair [a, b] means you must finish b before a. Return true if every course can be finished.",
    cases: [
      ["2", "[[1,0]]", "true"],
      ["2", "[[1,0],[0,1]]", "false"],
      ["3", "[[1,0],[2,1]]", "true"],
      ["3", "[[0,1],[1,0]]", "false"],
    ],
    hints: [
      "Draw an arrow from each course to the ones it unlocks. What shape makes it impossible?",
      "Take courses that need nothing first, then see what that unlocks.",
      "If you run out of free courses before taking them all, there is a cycle.",
    ],
    how: "You keep taking courses that need nothing. If some are never free, they wait on each other in a circle.",
    cost: "O(courses + pairs), because each arrow is followed once.",
  },
  {
    slug: "longest-substring-without-repeating-characters",
    fn: "lengthOfLongestSubstring",
    params: { s: "string" },
    returns: "integer",
    text: "Return the length of the longest run of characters in s with no character repeated.",
    cases: [
      ['"abcabcbb"', "3"],
      ['"bbbbb"', "1"],
      ['"pwwkew"', "3"],
      ['"abba"', "2"],
      ['""', "0"],
    ],
    hints: [
      "Keep a window with no repeats and grow it to the right.",
      "When a character repeats, move the left edge past its last position.",
      "The left edge must never move backwards.",
    ],
    how: "You slide a window along the string and jump its left edge past any repeat.",
    cost: "O(n), because each character is looked at once.",
  },
  {
    slug: "kth-smallest-element-in-a-bst",
    fn: "kthSmallest",
    params: { root: "TreeNode", k: "integer" },
    returns: "integer",
    text: "You get the root of a binary search tree. Return its kth smallest value, counting from 1.",
    cases: [
      ["[3,1,4,null,2]", "1", "1"],
      ["[5,3,6,2,4,null,null,1]", "3", "3"],
    ],
    hints: [
      "What order do you visit values in if you always go left first?",
      "Walk left, then the node, then right.",
      "Stop when you have counted k nodes.",
    ],
    how: "Walking left, node, right gives the values in sorted order, so you count to k.",
    cost: "O(height + k), since you stop early.",
  },
  {
    slug: "container-with-most-water",
    fn: "maxArea",
    params: { height: "integer[]" },
    returns: "integer",
    text: "Each number is the height of a wall, one step apart. Pick two walls that hold the most water between them and return how much that is.",
    cases: [
      ["[1,8,6,2,5,4,8,3,7]", "49"],
      ["[1,1]", "1"],
      ["[4,3,2,1,4]", "16"],
    ],
    hints: [
      "Start with the widest pair.",
      "The shorter wall sets the water level.",
      "Only moving the shorter wall can help.",
    ],
    how: "You start with the widest pair and keep moving the shorter wall inward.",
    cost: "O(n), one pass from both ends.",
  },
  {
    slug: "group-anagrams",
    fn: "groupAnagrams",
    params: { strs: "string[]" },
    returns: "string[][]",
    anyOrder: true,
    text: "Group the words that use exactly the same letters. The groups can be in any order.",
    cases: [
      ['["eat","tea","tan","ate","nat","bat"]', '[["bat"],["nat","tan"],["ate","eat","tea"]]'],
      ['[""]', '[[""]]'],
    ],
    hints: [
      "What do anagrams have in common that you could use as a key?",
      "Sort the letters of each word.",
      "Collect words under that key in a map.",
    ],
    how: "You sort the letters of each word and use that as the name of its group.",
    cost: "O(n k log k), where k is the longest word.",
  },
  {
    slug: "number-of-islands",
    fn: "numIslands",
    params: { grid: "string[][]" },
    returns: "integer",
    text: "The grid holds \"1\" for land and \"0\" for water. Land joined up, down, left or right is one island. Return how many islands there are.",
    cases: [
      ['[["1","1","0"],["0","1","0"],["0","0","1"]]', "2"],
      ['[["1","1"],["1","1"]]', "1"],
      ['[["0"]]', "0"],
    ],
    hints: [
      "When you find land, how do you avoid counting it again?",
      "Walk the whole island from the first square you find.",
      "Turn each square to water as you visit it.",
    ],
    how: "Each time you meet land you add one and sink the whole island.",
    cost: "O(rows × columns), because each square sinks once.",
  },
  {
    slug: "climbing-stairs",
    fn: "climbStairs",
    params: { n: "integer" },
    returns: "integer",
    text: "You climb one or two steps at a time. Return how many different ways there are to climb n steps.",
    cases: [
      ["2", "2"],
      ["3", "3"],
      ["10", "89"],
    ],
    hints: [
      "How could you arrive at the last step?",
      "You came from one step below or two.",
      "So add the ways for those two.",
    ],
    how: "Each step adds the ways to reach the two steps below it.",
    cost: "O(n) time and two numbers in memory.",
  },
  {
    slug: "search-in-rotated-sorted-array",
    fn: "search",
    params: { nums: "integer[]", target: "integer" },
    returns: "integer",
    text: "A sorted list was cut somewhere and the two parts swapped. Return the position of target, or -1 if it is not there.",
    cases: [
      ["[4,5,6,7,0,1,2]", "0", "4"],
      ["[4,5,6,7,0,1,2]", "3", "-1"],
      ["[1]", "1", "0"],
      ["[3,1]", "1", "1"],
    ],
    hints: [
      "Look at the middle. One of the two halves is always in order. Which?",
      "Check whether the target sits inside the ordered half.",
      "Keep that half if it does, and the other if not.",
    ],
    how: "You find the half that is in order and ask whether the target is inside it.",
    cost: "O(log n), because each round halves the list.",
  },
  {
    slug: "diameter-of-binary-tree",
    fn: "diameterOfBinaryTree",
    params: { root: "TreeNode" },
    returns: "integer",
    text: "Return the length of the longest path between any two nodes of the tree, counted in edges.",
    cases: [
      ["[1,2,3,4,5]", "3"],
      ["[1,2]", "1"],
    ],
    hints: [
      "The longest path bends at some node.",
      "At each node, add the depth of both sides.",
      "Return depth, and keep the best sum on the side.",
    ],
    how: "You measure the depth of each side and remember the largest sum.",
    cost: "O(n), each node once.",
  },
  {
    slug: "3sum",
    fn: "threeSum",
    params: { nums: "integer[]" },
    returns: "integer[][]",
    anyOrder: true,
    text: "Return every set of three numbers that adds up to 0. Do not return the same set twice. Any order is fine.",
    cases: [
      ["[-1,0,1,2,-1,-4]", "[[-1,-1,2],[-1,0,1]]"],
      ["[0,1,1]", "[]"],
      ["[0,0,0,0]", "[[0,0,0]]"],
    ],
    hints: [
      "Sort first.",
      "Fix one number and close in on the rest from both ends.",
      "Skip a number that equals the one before it.",
    ],
    how: "You sort, fix one number, and close in from both ends for the other two.",
    cost: "O(n²), one sweep for each fixed number.",
  },
  {
    slug: "two-sum",
    fn: "twoSum",
    params: { nums: "integer[]", target: "integer" },
    returns: "integer[]",
    anyOrder: true,
    text: "Return the positions of the two numbers that add up to target. There is exactly one answer.",
    cases: [
      ["[2,7,11,15]", "9", "[0,1]"],
      ["[3,2,4]", "6", "[1,2]"],
      ["[3,3]", "6", "[0,1]"],
    ],
    hints: [
      "For each number, what would its partner have to be?",
      "Keep the numbers you have passed in a map.",
      "Look for the partner before you add the number.",
    ],
    how: "You remember every number you pass and look up the partner each one needs.",
    cost: "O(n), one pass.",
  },
  {
    slug: "valid-parentheses",
    fn: "isValid",
    params: { s: "string" },
    returns: "boolean",
    text: "The string holds only brackets of the kinds (), [] and {}. Return true if every bracket is closed by the right kind in the right order.",
    cases: [
      ['"()[]{}"', "true"],
      ['"(]"', "false"],
      ['"([)]"', "false"],
      ['"("', "false"],
    ],
    hints: [
      "Which bracket has to close first?",
      "Put opening brackets on a stack.",
      "At the end the stack must be empty.",
    ],
    how: "You stack opening brackets and match each closing one with the top.",
    cost: "O(n), one pass.",
  },
  {
    slug: "binary-search",
    fn: "search",
    params: { nums: "integer[]", target: "integer" },
    returns: "integer",
    text: "The list is sorted. Return the position of target, or -1 if it is not there.",
    cases: [
      ["[-1,0,3,5,9,12]", "9", "4"],
      ["[-1,0,3,5,9,12]", "2", "-1"],
      ["[5]", "5", "0"],
    ],
    hints: [
      "Look at the middle first.",
      "Throw away the half that cannot hold the target.",
      "Take care that a list of one still gets checked.",
    ],
    how: "You halve the list until you land on the target.",
    cost: "O(log n).",
  },
  {
    slug: "house-robber",
    fn: "rob",
    params: { nums: "integer[]" },
    returns: "integer",
    text: "Each house holds some money, and you cannot take from two houses next to each other. Return the most you can take.",
    cases: [
      ["[1,2,3,1]", "4"],
      ["[2,7,9,3,1]", "12"],
      ["[2,1,1,2]", "4"],
    ],
    hints: [
      "At each house you take it or leave it.",
      "If you take it, add the best from two houses back.",
      "You only need the last two results.",
    ],
    how: "At each house you keep the better of taking it or skipping it.",
    cost: "O(n) time and two numbers in memory.",
  },
  {
    slug: "best-time-to-buy-and-sell-stock",
    fn: "maxProfit",
    params: { prices: "integer[]" },
    returns: "integer",
    text: "Buy on one day and sell on a later one. Return the largest profit, or 0 if there is none.",
    cases: [
      ["[7,1,5,3,6,4]", "5"],
      ["[7,6,4,3,1]", "0"],
    ],
    hints: [
      "If you sell today, when should you have bought?",
      "Keep the lowest price so far.",
      "Compare each day with it.",
    ],
    how: "You keep the lowest price so far and check today against it.",
    cost: "O(n), one pass.",
  },
  {
    slug: "merge-intervals",
    fn: "merge",
    params: { intervals: "integer[][]" },
    returns: "integer[][]",
    text: "Each pair is a start and an end. Join the ones that overlap and return what is left.",
    cases: [
      ["[[1,3],[2,6],[8,10],[15,18]]", "[[1,6],[8,10],[15,18]]"],
      ["[[1,4],[4,5]]", "[[1,5]]"],
      ["[[1,4],[2,3]]", "[[1,4]]"],
    ],
    hints: [
      "Sort by start.",
      "Compare each one with the last you kept.",
      "Keep the later of the two ends.",
    ],
    how: "After sorting, each interval either joins the last one or starts a new one.",
    cost: "O(n log n) for the sort.",
  },
  {
    slug: "product-of-array-except-self",
    fn: "productExceptSelf",
    params: { nums: "integer[]" },
    returns: "integer[]",
    text: "For each position, return the product of every other number. Do not divide.",
    cases: [
      ["[1,2,3,4]", "[24,12,8,6]"],
      ["[2,3]", "[3,2]"],
    ],
    hints: [
      "Split each answer into the part on the left and the part on the right.",
      "Go left to right once, then back.",
      "Keep a running product each way.",
    ],
    how: "You multiply everything to the left by everything to the right.",
    cost: "O(n), two passes.",
  },
  {
    slug: "rotting-oranges",
    fn: "orangesRotting",
    params: { grid: "integer[][]" },
    returns: "integer",
    text: "2 is a rotten orange, 1 is fresh and 0 is empty. Each minute, rot spreads to fresh oranges next to it. Return the minutes until none are fresh, or -1.",
    cases: [
      ["[[2,1,1],[1,1,0],[0,1,1]]", "4"],
      ["[[2,1,1],[0,1,1],[1,0,1]]", "-1"],
      ["[[0,2]]", "0"],
    ],
    hints: [
      "All rotten oranges spread at the same time.",
      "Start a queue with every rotten one.",
      "Each full round of the queue is one minute.",
    ],
    how: "You spread from every rotten orange at once and count the rounds.",
    cost: "O(rows × columns).",
  },
  {
    slug: "maximum-depth-of-binary-tree",
    fn: "maxDepth",
    params: { root: "TreeNode" },
    returns: "integer",
    text: "Return how many nodes are on the longest path from the root down to a leaf.",
    cases: [
      ["[3,9,20,null,null,15,7]", "3"],
      ["[1,null,2]", "2"],
      ["[]", "0"],
    ],
    hints: [
      "How deep is an empty tree?",
      "Ask each side for its depth.",
      "Take the larger and add one.",
    ],
    how: "Each node is one deeper than its deeper side.",
    cost: "O(n), each node once.",
  },
  {
    slug: "valid-palindrome",
    fn: "isPalindrome",
    params: { s: "string" },
    returns: "boolean",
    text: "Ignore capitals and anything that is not a letter or digit. Return true if the rest reads the same both ways.",
    cases: [
      ['"A man, a plan, a canal: Panama"', "true"],
      ['"race a car"', "false"],
      ['" "', "true"],
    ],
    hints: [
      "Clean the string first.",
      "Compare from both ends.",
      "Stop when they meet.",
    ],
    how: "You compare from both ends after cleaning the string.",
    cost: "O(n).",
  },
  {
    slug: "find-minimum-in-rotated-sorted-array",
    fn: "findMin",
    params: { nums: "integer[]" },
    returns: "integer",
    text: "A sorted list was cut somewhere and the two parts swapped. Return the smallest number.",
    cases: [
      ["[3,4,5,1,2]", "1"],
      ["[4,5,6,7,0,1,2]", "0"],
      ["[11,13,15]", "11"],
    ],
    hints: [
      "Compare the middle with the last number.",
      "If the middle is larger, the smallest is to its right.",
      "Otherwise it is the middle or to its left.",
    ],
    how: "You compare the middle with the end to see which side the cut is on.",
    cost: "O(log n).",
  },
  {
    slug: "jump-game",
    fn: "canJump",
    params: { nums: "integer[]" },
    returns: "boolean",
    text: "Each number is the longest jump you can make from there. Return true if you can reach the last position from the first.",
    cases: [
      ["[2,3,1,1,4]", "true"],
      ["[3,2,1,0,4]", "false"],
      ["[0]", "true"],
    ],
    hints: [
      "Track the farthest place you can reach.",
      "If you stand past it, you are stuck.",
      "You never need to try single jumps.",
    ],
    how: "You track the farthest reach and stop if you fall behind it.",
    cost: "O(n), one pass.",
  },
  {
    slug: "reverse-linked-list",
    fn: "reverseList",
    params: { head: "ListNode" },
    returns: "ListNode",
    text: "You get the first node of a linked list. Turn every link around and return the new first node.",
    cases: [
      ["[1,2,3,4,5]", "[5,4,3,2,1]"],
      ["[1,2]", "[2,1]"],
      ["[]", "[]"],
    ],
    hints: [
      "What does each node need to point at?",
      "Save the next node before you change a link.",
      "Walk with two names, the previous node and the current one.",
    ],
    how: "You walk the list once and point each node back at the one before it.",
    cost: "O(n) time and no extra memory.",
  },
  {
    slug: "subsets",
    fn: "subsets",
    params: { nums: "integer[]" },
    returns: "integer[][]",
    anyOrder: true,
    text: "The numbers are all different. Return every group you can make from them, including the empty one. Any order is fine.",
    cases: [
      ["[1,2,3]", "[[],[1],[2],[1,2],[3],[1,3],[2,3],[1,2,3]]"],
      ["[0]", "[[],[0]]"],
    ],
    hints: [
      "For each number you have two choices.",
      "Add it and go on, then take it back out and go on.",
      "Save a copy of the group when you run out of numbers.",
    ],
    how: "At each number you try both with it and without it.",
    cost: "O(n × 2ⁿ), because there are 2ⁿ groups.",
  },
  {
    slug: "kth-largest-element-in-an-array",
    fn: "findKthLargest",
    params: { nums: "integer[]", k: "integer" },
    returns: "integer",
    text: "Return the number that would be in place k if the list were sorted from large to small.",
    cases: [
      ["[3,2,1,5,6,4]", "2", "5"],
      ["[3,2,3,1,2,4,5,5,6]", "4", "4"],
    ],
    hints: [
      "You only need to keep k numbers.",
      "Which of those k would you throw out first?",
      "A min heap of size k has the answer on top.",
    ],
    how: "You keep the k largest numbers and the smallest of them is the answer.",
    cost: "O(n log k) with a heap.",
  },
];

const BY_SLUG = new Map(PROBLEMS.map((p) => [p.slug, p]));

export const isBuiltIn = (slug: string) => BY_SLUG.has(slug);

/** Written help for the built-in problems, used when AI help isn't set up. */
export const writtenHelp = (slug: string) => BY_SLUG.get(slug);

export function builtIn(slug: string, now: number): Problem | null {
  const p = BY_SLUG.get(slug);
  const listed = LISTED.get(slug);
  if (!p || !listed) return null;
  const params = Object.entries(p.params).map(([name, type]) => ({ name, type }));
  const signature: Signature = { name: p.fn, params, returns: p.returns, isClass: false };
  return {
    slug,
    number: listed.number,
    questionId: "",
    title: listed.title,
    difficulty: listed.difficulty,
    skills: [],
    content: `<p>${p.text.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`,
    snippets: [{ lang: "JavaScript", langSlug: "javascript", code: starter(p) }],
    signature,
    cases: p.cases.map((c) => ({ input: c.slice(0, -1).join("\n"), expected: c.at(-1)! })),
    anyOrder: p.anyOrder ?? false,
    source: "builtin",
    fetchedAt: now,
  };
}

function starter({ fn, params }: BuiltIn): string {
  const types = Object.values(params);
  const about = types.includes("TreeNode")
    ? "// A node has val, left and right.\n"
    : types.includes("ListNode")
      ? "// A node has val and next.\n"
      : "";
  return `${about}var ${fn} = function(${Object.keys(params).join(", ")}) {\n    \n};`;
}
