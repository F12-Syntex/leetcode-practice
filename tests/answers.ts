/** What a good model could send back, for problems of very different shapes. Also used to try the screens without a key. */
const steps = (...codes: string[]) => codes;

const [w1, w2, w3, w4] = steps(
  `var lengthOfLongestSubstring = function(s) {
    let best = 0;
    return best;
};`,
  `var lengthOfLongestSubstring = function(s) {
    const last = new Map();
    let best = 0;
    for (let right = 0; right < s.length; right++) {
        last.set(s[right], right);
    }
    return best;
};`,
  `var lengthOfLongestSubstring = function(s) {
    const last = new Map();
    let left = 0;
    let best = 0;
    for (let right = 0; right < s.length; right++) {
        if (last.has(s[right])) left = Math.max(left, last.get(s[right]) + 1);
        last.set(s[right], right);
    }
    return best;
};`,
  `var lengthOfLongestSubstring = function(s) {
    const last = new Map();
    let left = 0;
    let best = 0;
    for (let right = 0; right < s.length; right++) {
        if (last.has(s[right])) left = Math.max(left, last.get(s[right]) + 1);
        last.set(s[right], right);
        best = Math.max(best, right - left + 1);
    }
    return best;
};`,
);
const window = [
  { kind: "row", name: "s", data: "=s", pointers: [{ at: "=left", label: "left" }, { at: "=right", label: "right" }], range: ["=left", "=right"] },
  { kind: "map", name: "last seen at", data: "=last", marks: [{ at: "=s[right]" }] },
];

const [i1, i2, i3, i4] = steps(
  `var numIslands = function(grid) {
    let count = 0;
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[0].length; c++) {
        }
    }
    return count;
};`,
  `var numIslands = function(grid) {
    let count = 0;
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[0].length; c++) {
            if (grid[r][c] === "1") {
                count++;
            }
        }
    }
    return count;
};`,
  `var numIslands = function(grid) {
    let count = 0;
    const sink = (r, c) => {
        if (grid[r]?.[c] !== "1") return;
        grid[r][c] = "0";
    };
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[0].length; c++) {
            if (grid[r][c] === "1") {
                count++;
                sink(r, c);
            }
        }
    }
    return count;
};`,
  `var numIslands = function(grid) {
    let count = 0;
    const sink = (r, c) => {
        if (grid[r]?.[c] !== "1") return;
        grid[r][c] = "0";
        sink(r + 1, c);
        sink(r - 1, c);
        sink(r, c + 1);
        sink(r, c - 1);
    };
    for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[0].length; c++) {
            if (grid[r][c] === "1") {
                count++;
                sink(r, c);
            }
        }
    }
    return count;
};`,
);
const map = [{ kind: "grid", name: "grid", data: "=grid", marks: [{ at: "=[r, c]", tone: "on" }] }, { kind: "value", name: "count", data: "=count" }];

const [l1, l2, l3] = steps(
  `var reverseList = function(head) {
    let before = null;
    return before;
};`,
  `var reverseList = function(head) {
    let before = null;
    while (head) {
        const after = head.next;
        head = after;
    }
    return before;
};`,
  `var reverseList = function(head) {
    let before = null;
    while (head) {
        const after = head.next;
        head.next = before;
        before = head;
        head = after;
    }
    return before;
};`,
);
const chain = [
  { kind: "list", name: "turned round", data: "=before", pointers: [{ at: "=before", label: "before" }] },
  { kind: "list", name: "still to do", data: "=head", pointers: [{ at: "=head", label: "head" }] },
];

const [m1, m2, m3] = steps(
  `var merge = function(intervals) {
    intervals.sort((a, b) => a[0] - b[0]);
    const out = [];
    return out;
};`,
  `var merge = function(intervals) {
    intervals.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const [start, end] of intervals) {
        out.push([start, end]);
    }
    return out;
};`,
  `var merge = function(intervals) {
    intervals.sort((a, b) => a[0] - b[0]);
    const out = [];
    for (const [start, end] of intervals) {
        const last = out.at(-1);
        if (last && start <= last[1]) last[1] = Math.max(last[1], end);
        else out.push([start, end]);
    }
    return out;
};`,
);
const line = [{ kind: "spans", name: "sorted by start", data: "=intervals" }, { kind: "spans", name: "merged so far", data: "=out", marks: [{ at: "=out.length - 1" }] }];

export const LESSONS: Record<string, object> = {
  "longest-substring-without-repeating-characters": {
    idea: "Slide a window along the string, and jump its left edge past a repeat.",
    time: "O(n)", space: "O(n)", run: "", input: '"abcadb"',
    parts: [
      {
        name: "Keep the best so far", ask: "What should the answer be for an empty string?", when: "",
        picture: [{ kind: "row", name: "s", data: ["a", "b", "c", "a", "d", "b"], range: [0, 2] }],
        options: [{ text: "0", wrong: "" }, { text: "1", wrong: "One character needs a string with at least one in it." }, { text: "-1", wrong: "The problem asks for a length, and a length is never below 0." }],
        why: "Nothing has been found yet, so the best length starts at 0 and only grows.", write: "Make a variable for the best length so far, and return it at the end.",
        hint: "It starts at the answer for an empty string.", shape: "let best = ___;\nreturn best;", code: w1, watch: ["best"],
      },
      {
        name: "Remember where letters were", ask: "You reach the second “a”. What do you need to know about the first one?", when: "right === 3", picture: window,
        options: [{ text: "How many there are", wrong: "A count tells you there is a repeat, but not where to carry on from." }, { text: "Its position", wrong: "" }, { text: "Nothing", wrong: "Then you couldn't tell that “a” came up before." }],
        why: "With the position you can skip straight past the first “a”.", write: "Go through the string, and save the position each letter was last seen at.",
        hint: "A Map from a letter to a position does this.", shape: "const last = new Map();\nfor (let right = 0; right < s.length; right++) {\n    last.set(___, ___);\n}", code: w2, watch: ["last"],
      },
      {
        name: "Jump past the repeat", ask: "The window is “abc” and the next letter is “a”. Where should left go?", when: "right === 3 && left === 1", picture: window,
        options: [{ text: "To 3, the new “a”", wrong: "That throws away “bc”, which is still fine to keep." }, { text: "Stay at 0", wrong: "Then the window holds “a” twice." }, { text: "To 1, just past the old “a”", wrong: "" }],
        why: "Everything after the old “a” is still free of repeats, so you keep it.", write: "When the letter was seen before, move left to just past it. Left must never go backwards.",
        hint: "The old position may already be behind left, so take the larger of the two.", shape: "if (last.has(s[right])) left = Math.max(___, ___);", code: w3, watch: ["left"],
      },
      {
        name: "Measure the window", ask: "Left is 1 and right is 3. How long is the window?", when: "right === 3 && left === 1", picture: window,
        options: [{ text: "2", wrong: "Count the boxes: b, c and a are three." }, { text: "3", wrong: "" }, { text: "4", wrong: "That would include the first “a” at 0." }],
        why: "Both ends count, so it is right minus left, plus one.", write: "At the end of each round, keep the longer of the best length and this window's length.",
        hint: "Both ends are part of the window.", shape: "best = Math.max(best, ___);", code: w4, watch: ["best"],
      },
    ],
  },
  "number-of-islands": {
    idea: "Each time you find land, count it and sink the whole island.", time: "O(rows × columns)", space: "O(rows × columns)", run: "",
    input: '[["1","1","0"],["0","1","0"],["0","0","1"]]',
    parts: [
      {
        name: "Visit every square", ask: "Which squares could be the start of an island?", when: "", picture: [{ kind: "grid", name: "grid", data: [["1", "1", "0"], ["0", "1", "0"], ["0", "0", "1"]] }],
        options: [{ text: "Any of them", wrong: "" }, { text: "Only the top row", wrong: "The bottom right square is an island of its own." }, { text: "Only the edges", wrong: "An island can sit in the middle." }],
        why: "Land can be anywhere, so you look at every square once.", write: "Go through each row, and each square in it. Return a count that starts at 0.", hint: "One loop inside another.", shape: "for (let r = 0; r < ___; r++) {\n    for (let c = 0; c < ___; c++) {\n    }\n}", code: i1, watch: ["count"],
      },
      {
        name: "Count when you see land", ask: "Counting every “1” in this grid gives 4. Why is that too many?", when: "r === 0 && c === 1", picture: map,
        options: [{ text: "Water is counted too", wrong: "Only the squares with “1” are counted here." }, { text: "One island has several squares", wrong: "" }, { text: "The last row is missed", wrong: "Every row is visited." }],
        why: "Three of the squares touch, so they are one island. The next parts put that right.", write: "When the square is land, add one to the count.", hint: "Land is the text “1”, not the number.", shape: 'if (grid[r][c] === ___) {\n    count++;\n}', code: i2, watch: ["count"],
      },
      {
        name: "Sink a square", ask: "How can you make sure a square is never counted again?", when: "count === 1", picture: map,
        options: [{ text: "Turn it into water", wrong: "" }, { text: "Skip the next square", wrong: "The next square can belong to another island." }, { text: "Stop the loop", wrong: "Then the island at the bottom right is never found." }],
        why: "Water is ignored, so a sunk square can't be counted twice.", write: "Write a function that turns one square of land into “0”, and call it after counting.", hint: "Return straight away when the square isn't land or isn't in the grid.", shape: 'const sink = (r, c) => {\n    if (___) return;\n    grid[r][c] = "0";\n};', code: i3, watch: ["grid"],
      },
      {
        name: "Sink the whole island", ask: "You sank this square. Which ones go next?", when: "count === 1", picture: map,
        options: [{ text: "All eight around it", wrong: "Corners that touch don't join two islands here." }, { text: "The four beside it", wrong: "" }, { text: "Only the one to the right", wrong: "This island also goes down." }],
        why: "Each of them does the same for its own neighbours, until the island is gone.", write: "In the function, do the same for the squares below, above, right and left.", hint: "The function can call itself.", shape: "sink(r + 1, c);\n___;\n___;\n___;", code: i4, watch: ["grid"],
      },
    ],
  },
  "reverse-linked-list": {
    idea: "Turn one arrow round at a time, and remember what came before and after.", time: "O(n)", space: "O(1)", run: "", input: "[1,2,3,4]",
    parts: [
      {
        name: "Start with nothing behind", ask: "After reversing 1 → 2 → 3, what does node 1 point at?", when: "", picture: [{ kind: "list", name: "list", data: [1, 2, 3], marks: [{ at: 0 }] }],
        options: [{ text: "Node 2", wrong: "That is the arrow you are turning round." }, { text: "Nothing", wrong: "" }, { text: "Node 3", wrong: "Node 3 becomes the first one." }],
        why: "Node 1 ends up last, so nothing comes after it.", write: "Make a variable for the part that is already turned round, and return it.", hint: "Nothing is turned round yet.", shape: "let before = ___;\nreturn before;", code: l1, watch: ["before"],
      },
      {
        name: "Walk along the list", ask: "You are about to change node 1's arrow. What would you lose?", when: "head.val === 1", picture: chain,
        options: [{ text: "Node 1", wrong: "You are holding node 1." }, { text: "The rest of the list", wrong: "" }, { text: "Nothing", wrong: "Only node 1's arrow leads to node 2." }],
        why: "Save the next node first, and you can still get to it.", write: "Loop while there is a node. Save the one after it, and move on to that one at the end.", hint: "Save head.next before anything else.", shape: "while (head) {\n    const after = ___;\n    head = ___;\n}", code: l2, watch: ["head"],
      },
      {
        name: "Turn the arrow round", ask: "Where should node 2 point now?", when: "head.val === 2", picture: chain,
        options: [{ text: "At before", wrong: "" }, { text: "At after", wrong: "It does already. That is the old direction." }, { text: "At itself", wrong: "Then the list never ends." }],
        why: "Then node 2 is the front of the part that is turned round.", write: "Point the node at before, then make it the new before.", hint: "Two lines, between saving the next node and moving on.", shape: "head.next = ___;\nbefore = ___;", code: l3, watch: ["before"],
      },
    ],
  },
  "merge-intervals": {
    idea: "Sort by start, and each one can only overlap the last.", time: "O(n log n)", space: "O(n)", run: "", input: "[[8,10],[1,3],[2,6],[15,18]]",
    parts: [
      {
        name: "Sort them first", ask: "What do you gain from sorting them by where they start?", when: "", picture: [{ kind: "spans", name: "as given", data: [[8, 10], [1, 3], [2, 6], [15, 18]] }],
        options: [{ text: "They can't overlap any more", wrong: "1 to 3 and 2 to 6 still do." }, { text: "Overlaps end up side by side", wrong: "" }, { text: "Nothing", wrong: "Without it you would compare every pair." }],
        why: "Once sorted, one that overlaps comes straight after.", write: "Sort by the first number, and make an empty list for the answer.", hint: "sort takes a function that compares two of them.", shape: "intervals.sort((a, b) => ___);\nconst out = [];", code: m1, watch: ["intervals", "out"],
      },
      {
        name: "Go through them", ask: "Which one goes into the answer first?", when: "out.length === 1", picture: line,
        options: [{ text: "The longest", wrong: "Length says nothing about overlaps." }, { text: "The one that starts first", wrong: "" }], why: "Nothing comes before it.", write: "Go through them and put each one in the answer.", hint: "", shape: "for (const [start, end] of intervals) {\n    out.push(___);\n}", code: m2, watch: ["out"],
      },
      {
        name: "Join the overlaps", ask: "1 to 3 is in, and 2 to 6 comes next. What should happen?", when: "out.length === 1 && start === 2", picture: line,
        options: [{ text: "Make it 1 to 6", wrong: "" }, { text: "Make it 2 to 6", wrong: "Then you lose the part from 1 to 2." }, { text: "Keep both", wrong: "They overlap from 2 to 3." }],
        why: "It keeps the earlier start and the later end.", write: "When it starts before the last one ends, make the last one longer. If not, add it.", hint: "The new one can end inside the last one, so take the later end.", shape: "if (last && start <= ___) last[1] = Math.max(___, ___);\nelse out.push([start, end]);", code: m3, watch: ["out"],
      },
    ],
  },
};

export const WRONG_WINDOW = w4.replace("Math.max(left, last.get(s[right]) + 1)", "last.get(s[right]) + 1");

export const PLAY = {
  phrases: [
    { text: "longest substring", say: "A substring is a stretch without gaps. “abc” counts, “abd” doesn't.", picture: [{ kind: "row", name: "s", data: "abcadb", range: [0, 2] }] },
    { text: "no character twice", say: "The second “a” would break it.", picture: [{ kind: "row", name: "s", data: "abca", marks: [{ at: [0, 3], tone: "bad" }] }] },
  ],
  try: { ask: "Tap the longest stretch without a repeat.", picture: [{ kind: "row", name: "s", data: "ddefd" }], answers: [[1, 2, 3], [2, 3, 4]], why: "“def” and “efd” are both three long, and either one is right.", nudge: "Look for a stretch where every letter is different." },
};
