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

const along = [
  { kind: "row", name: "s", data: "=s", pointers: [{ at: "=right", label: "now" }] },
  { kind: "map", name: "last seen at", data: "=last" },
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

const [g1, g2, g3] = steps(
  `var groupAnagrams = function(strs) {
    for (const word of strs) {
        const label = [...word].sort().join("");
    }
    return [];
};`,
  `var groupAnagrams = function(strs) {
    const groups = new Map();
    for (const word of strs) {
        const label = [...word].sort().join("");
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(word);
    }
    return [];
};`,
  `var groupAnagrams = function(strs) {
    const groups = new Map();
    for (const word of strs) {
        const label = [...word].sort().join("");
        if (!groups.has(label)) groups.set(label, []);
        groups.get(label).push(word);
    }
    return [...groups.values()];
};`,
);

export const LESSONS: Record<string, object> = {
  "group-anagrams": {
    idea: "Words that are anagrams look the same once their letters are in order, so that is where you keep them together.", time: "O(n × k log k)", space: "O(n × k)", run: "", input: '["eat","tea","tan","ate","nat","bat"]',
    problem: {
      goal: "Put the words that use exactly the same letters into groups.", given: "A list of words.", wanted: "A list of groups. Words in one group are anagrams of each other, which means the same letters in another order. The order of the groups doesn't matter.",
      input: [{ kind: "row", name: "six words go in", data: ["eat", "tea", "tan", "ate", "nat", "bat"] }],
      output: [{ kind: "row", name: "three groups come out", data: ["eat", "tea", "ate"] }, { kind: "row", name: "", data: ["tan", "nat"] }, { kind: "row", name: "", data: ["bat"] }],
      because: "“eat”, “tea” and “ate” all use one a, one e and one t. Nothing else has the letters of “bat”, so it is a group by itself.",
      check: { ask: "How many groups do these three words make?", picture: [{ kind: "row", name: "", data: ["dog", "cat", "god"] }], options: [{ text: "1", wrong: "“cat” has a c, and the other two don't." }, { text: "2", wrong: "" }, { text: "3", wrong: "“dog” and “god” use the same letters." }], why: "“dog” and “god” go together, and “cat” is alone." },
    },
    steps: [
      {
        name: "Try it by hand", sofar: "", next: "Before any code, look at how you can tell that two words belong together.", when: "", picture: [{ kind: "row", name: "", data: ["eat", "tea", "tan"] }],
        question: { ask: "Two of these belong together. What do those two have in common that “tan” doesn't?", options: [{ text: "They are three letters long", wrong: "So is “tan”." }, { text: "They have the same letters, in another order", wrong: "" }, { text: "They have a “t” in them", wrong: "“tan” has one too." }], why: "Only the order is different. If the order didn't matter, “eat” and “tea” would be the same word." }, build: null,
      },
      {
        name: "Make the order not matter", sofar: "Two words belong together when only the order of their letters is different.", next: "Comparing every word with every other one gets slow with thousands of words. It would be better to turn each word, by itself, into something its anagrams turn into as well.", when: "", picture: [{ kind: "row", name: "", data: ["eat", "tea"] }],
        question: { ask: "What can you do to “eat” and to “tea” so that both come out exactly the same?", options: [{ text: "Put their letters in alphabetical order", wrong: "" }, { text: "Write them backwards", wrong: "That gives “tae” and “aet”, which are still different." }, { text: "Keep only the first letter", wrong: "That gives “e” and “t”." }], why: "Both become “aet”, and so does “ate”. “tan” becomes “ant”." }, build: null,
      },
      {
        name: "Give every word a label", sofar: "With its letters in order, a word looks the same as all its anagrams.", next: "Now do that for every word in the list. We'll call the result its label.", terms: [{ word: "label", means: "the word with its letters in alphabetical order, such as “aet” for “tea”" }], when: "", picture: [], question: null,
        build: { write: "Go through the words. For each one, make its label. Return an empty list for now.", hint: "Split the word into letters, sort them, and join them up again.", shape: "for (const word of strs) {\n    const label = [...word].___.join(\"\");\n}\nreturn [];", code: g1, watch: ["label"] },
      },
      {
        name: "Keep the same labels together", sofar: "Every word has a label, and anagrams have the same one.", next: "The words with one label have to end up in one place, and that place should be quick to find again when the label comes back.", when: 'word === "tea" && label === "aet"', picture: [{ kind: "value", name: "word", data: "=word" }, { kind: "value", name: "label", data: "=label" }],
        question: { ask: "“eat” is put away already. Now “tea” has the label “aet” too. How do you find where “eat” went?", options: [{ text: "Look through all the groups until one fits", wrong: "That works, but with thousands of groups you would look through them for every word." }, { text: "Sort the whole list of words", wrong: "That puts “ate” and “bat” side by side, and they don't belong together." }, { text: "Look up “aet” in a map from label to words", wrong: "" }], why: "A map finds a label in one go, however many groups there are." },
        build: { write: "Before the loop, make an empty map. In the loop, add the word to the list its label has in the map, and start that list if there isn't one.", hint: "Check if the map has the label before you add to its list.", shape: "if (!groups.has(label)) groups.set(label, ___);\ngroups.get(label).___;", code: g2, watch: ["groups"] },
      },
      {
        name: "Hand back the groups", sofar: "Every word is in the list that belongs to its label.", next: "The answer is only the lists. The labels were for finding them.", when: 'groups.get("abt")?.length === 1', picture: [{ kind: "map", name: "groups", data: "=groups" }], question: null,
        build: { write: "Return the lists from the map, without their labels.", hint: "A map can give you just its values.", shape: "return [...groups.___];", code: g3, watch: [] },
      },
    ],
  },
  "longest-substring-without-repeating-characters": {
    idea: "Slide a window along the string, and jump its left edge past a repeat.",
    time: "O(n)", space: "O(n)", run: "", input: '"abcadb"',
    problem: {
      goal: "Find how long you can go in a string without meeting the same character twice.", given: "A string.", wanted: "One number: the length of the longest stretch where every character is different.",
      input: [{ kind: "row", name: "s", data: "abcabcbb", range: [0, 2] }], output: [{ kind: "value", name: "answer", data: 3 }], because: "“abc” is three long. The next letter is “a” again, and no other stretch gets past three.",
      check: { ask: "What is the answer for “aab”?", picture: [{ kind: "row", name: "s", data: "aab" }], options: [{ text: "3", wrong: "The whole string has “a” in it twice." }, { text: "2", wrong: "" }, { text: "1", wrong: "“ab” at the end is two different letters." }], why: "“ab” has no repeat, and “aab” does." },
    },
    steps: [
      {
        name: "Keep the best so far", sofar: "", next: "We are after one number, so we need somewhere to keep the best length so far, with something sensible in it from the start.", when: "",
        picture: [{ kind: "row", name: "s", data: ["a", "b", "c", "a", "d", "b"], range: [0, 2] }],
        question: { ask: "What should the answer be for an empty string?", options: [{ text: "0", wrong: "" }, { text: "1", wrong: "One character needs a string with at least one in it." }, { text: "-1", wrong: "The problem asks for a length, and a length is never below 0." }],
        why: "Nothing has been found yet, so the best length starts at 0 and only grows." }, build: { write: "Make a variable for the best length so far, and return it at the end.",
        hint: "It starts at the answer for an empty string.", shape: "let best = ___;\nreturn best;", code: w1, watch: ["best"] },
      },
      {
        name: "Remember where letters were", sofar: "We have a place for the answer, and the code always returns 0.", next: "Going along the string one letter at a time, we need to notice when a letter comes up again.", when: "right === 3", picture: along,
        question: { ask: "You reach the second “a”. What do you need to know about the first one?", options: [{ text: "How many there are", wrong: "A count tells you there is a repeat, but not where to carry on from." }, { text: "Its position", wrong: "" }, { text: "Nothing", wrong: "Then you couldn't tell that “a” came up before." }],
        why: "With the position you can skip straight past the first “a”." }, build: { write: "Go through the string, and save the position each letter was last seen at.",
        hint: "A Map from a letter to a position does this.", shape: "const last = new Map();\nfor (let right = 0; right < s.length; right++) {\n    last.set(___, ___);\n}", code: w2, watch: ["last"] },
      },
      {
        name: "Jump past the repeat", sofar: "We go through the string and know where each letter was last.", next: "The stretch we are looking at runs from a left end to a right end. When its next letter is a repeat, it has to start later.", when: "right === 3 && left === 1", picture: window,
        question: { ask: "The window is “abc” and the next letter is “a”. Where should left go?", options: [{ text: "To 3, the new “a”", wrong: "That throws away “bc”, which is still fine to keep." }, { text: "Stay at 0", wrong: "Then the window holds “a” twice." }, { text: "To 1, just past the old “a”", wrong: "" }],
        why: "Everything after the old “a” is still free of repeats, so you keep it." }, build: { write: "When the letter was seen before, move left to just past it. Left must never go backwards.",
        hint: "The old position may already be behind left, so take the larger of the two.", shape: "if (last.has(s[right])) left = Math.max(___, ___);", code: w3, watch: ["left"] },
      },
      {
        name: "Measure the window", sofar: "The stretch from left to right never has a repeat in it.", next: "Every one of those stretches could be the longest, so we have to measure each one.", when: "right === 3 && left === 1", picture: window,
        question: { ask: "Left is 1 and right is 3. How long is the window?", options: [{ text: "2", wrong: "Count the boxes: b, c and a are three." }, { text: "3", wrong: "" }, { text: "4", wrong: "That would include the first “a” at 0." }],
        why: "Both ends count, so it is right minus left, plus one." }, build: { write: "At the end of each round, keep the longer of the best length and this window's length.",
        hint: "Both ends are part of the window.", shape: "best = Math.max(best, ___);", code: w4, watch: ["best"] },
      },
    ],
  },
  "number-of-islands": {
    idea: "Each time you find land, count it and sink the whole island.", time: "O(rows × columns)", space: "O(rows × columns)", run: "",
    input: '[["1","1","0"],["0","1","0"],["0","0","1"]]',
    problem: {
      goal: "Count the islands on a map.", given: "A grid of squares, where “1” is land and “0” is water.", wanted: "How many islands there are. Land that touches at a side is the same island, and corners don't count.",
      input: [{ kind: "grid", name: "grid", data: [["1", "1", "0"], ["0", "1", "0"], ["0", "0", "1"]], marks: [{ at: [[0, 0], [0, 1], [1, 1]], tone: "on" }, { at: [2, 2], tone: "good" }] }], output: [{ kind: "value", name: "islands", data: 2 }], because: "Three squares of land join up at their sides. The one at the bottom right only touches a corner, so it is an island of its own.",
      check: { ask: "How many islands are here?", picture: [{ kind: "grid", name: "grid", data: [["1", "0"], ["0", "1"]] }], options: [{ text: "1", wrong: "They only touch at a corner, which doesn't join them." }, { text: "2", wrong: "" }], why: "Neither one has land at its sides." },
    },
    steps: [
      {
        name: "Visit every square", sofar: "", next: "An island can be anywhere in the grid, so the first thing we need is a way to look at every square.", when: "", picture: [{ kind: "grid", name: "grid", data: [["1", "1", "0"], ["0", "1", "0"], ["0", "0", "1"]] }],
        question: { ask: "Which squares could be the start of an island?", options: [{ text: "Any of them", wrong: "" }, { text: "Only the top row", wrong: "The bottom right square is an island of its own." }, { text: "Only the edges", wrong: "An island can sit in the middle." }],
        why: "Land can be anywhere, so you look at every square once." }, build: { write: "Go through each row, and each square in it. Return a count that starts at 0.", hint: "One loop inside another.", shape: "for (let r = 0; r < ___; r++) {\n    for (let c = 0; c < ___; c++) {\n    }\n}", code: i1, watch: ["count"] },
      },
      {
        name: "Count when you see land", sofar: "We visit every square and return a count that never changes.", next: "Finding land has to change the count. Let's try the simplest thing first.", when: "r === 0 && c === 1", picture: map,
        question: { ask: "Counting every “1” in this grid gives 4. Why is that too many?", options: [{ text: "Water is counted too", wrong: "Only the squares with “1” are counted here." }, { text: "One island has several squares", wrong: "" }, { text: "The last row is missed", wrong: "Every row is visited." }],
        why: "Three of the squares touch, so they are one island. The next steps put that right." }, build: { write: "When the square is land, add one to the count.", hint: "Land is the text “1”, not the number.", shape: 'if (grid[r][c] === ___) {\n    count++;\n}', code: i2, watch: ["count"] },
      },
      {
        name: "Sink a square", sofar: "We count every square of land, which is too many.", next: "An island has to be counted once, at the first square of it that we meet. The others must not count later.", when: "count === 1", picture: map,
        question: { ask: "How can you make sure a square is never counted again?", options: [{ text: "Turn it into water", wrong: "" }, { text: "Skip the next square", wrong: "The next square can belong to another island." }, { text: "Stop the loop", wrong: "Then the island at the bottom right is never found." }],
        why: "Water is ignored, so a sunk square can't be counted twice." }, build: { write: "Write a function that turns one square of land into “0”, and call it after counting.", hint: "Return straight away when the square isn't land or isn't in the grid.", shape: 'const sink = (r, c) => {\n    if (___) return;\n    grid[r][c] = "0";\n};', code: i3, watch: ["grid"] },
      },
      {
        name: "Sink the whole island", sofar: "A square that was counted is gone, but its neighbours are still there.", next: "The rest of the same island has to go too, before we carry on looking.", when: "count === 1", picture: map,
        question: { ask: "You sank this square. Which ones go next?", options: [{ text: "All eight around it", wrong: "Corners that touch don't join two islands here." }, { text: "The four beside it", wrong: "" }, { text: "Only the one to the right", wrong: "This island also goes down." }],
        why: "Each of them does the same for its own neighbours, until the island is gone." }, build: { write: "In the function, do the same for the squares below, above, right and left.", hint: "The function can call itself.", shape: "sink(r + 1, c);\n___;\n___;\n___;", code: i4, watch: ["grid"] },
      },
    ],
  },
  "reverse-linked-list": {
    idea: "Turn one arrow round at a time, and remember what came before and after.", time: "O(n)", space: "O(1)", run: "", input: "[1,2,3,4]",
    problem: {
      goal: "Turn a linked list round, so that it runs from its last node to its first.", given: "The first node of a list. Each node only knows the one after it.", wanted: "The node that is first once the list is turned round.",
      input: [{ kind: "list", name: "list", data: [1, 2, 3] }], output: [{ kind: "list", name: "turned round", data: [3, 2, 1] }], because: "3 was last, so it comes first, and 1 ends up last.",
      check: { ask: "Which node do you return for 5 → 8?", picture: [{ kind: "list", name: "list", data: [5, 8] }], options: [{ text: "5", wrong: "5 comes last once it is turned round." }, { text: "8", wrong: "" }], why: "8 was at the end, so now it leads the list." },
    },
    steps: [
      {
        name: "Start with nothing behind", sofar: "", next: "Every arrow in the list has to point the other way, so let's see what that means for the first node.", when: "", picture: [{ kind: "list", name: "list", data: [1, 2, 3], marks: [{ at: 0 }] }],
        question: { ask: "After reversing 1 → 2 → 3, what does node 1 point at?", options: [{ text: "Node 2", wrong: "That is the arrow you are turning round." }, { text: "Nothing", wrong: "" }, { text: "Node 3", wrong: "Node 3 becomes the first one." }],
        why: "Node 1 ends up last, so nothing comes after it." }, build: { write: "Make a variable for the part that is already turned round, and return it.", hint: "Nothing is turned round yet.", shape: "let before = ___;\nreturn before;", code: l1, watch: ["before"] },
      },
      {
        name: "Walk along the list", sofar: "The node that was first ends up pointing at nothing, and we return that nothing for now.", next: "Now we need to visit every node. Changing an arrow while we walk is risky, so first a safe way to move along.", when: "head.val === 1", picture: chain,
        question: { ask: "You are about to change node 1's arrow. What would you lose?", options: [{ text: "Node 1", wrong: "You are holding node 1." }, { text: "The rest of the list", wrong: "" }, { text: "Nothing", wrong: "Only node 1's arrow leads to node 2." }],
        why: "Save the next node first, and you can still get to it." }, build: { write: "Loop while there is a node. Save the one after it, and move on to that one at the end.", hint: "Save head.next before anything else.", shape: "while (head) {\n    const after = ___;\n    head = ___;\n}", code: l2, watch: ["head"] },
      },
      {
        name: "Turn the arrow round", sofar: "We can walk the whole list, and always know the next node before we touch anything.", next: "All that is left is to change the arrow of the node we are at.", when: "head.val === 2", picture: chain,
        question: { ask: "Where should node 2 point now?", options: [{ text: "At before", wrong: "" }, { text: "At after", wrong: "It does already. That is the old direction." }, { text: "At itself", wrong: "Then the list never ends." }],
        why: "Then node 2 is the front of the part that is turned round." }, build: { write: "Point the node at before, then make it the new before.", hint: "Two lines, between saving the next node and moving on.", shape: "head.next = ___;\nbefore = ___;", code: l3, watch: ["before"] },
      },
    ],
  },
  "merge-intervals": {
    idea: "Sort by start, and each one can only overlap the last.", time: "O(n log n)", space: "O(n)", run: "", input: "[[8,10],[1,3],[2,6],[15,18]]",
    problem: {
      goal: "Join the time slots that overlap, so that none of them overlap any more.", given: "A list of slots, each with a start and an end.", wanted: "The same time covered, with as few slots as possible.",
      input: [{ kind: "spans", name: "intervals", data: [[1, 3], [2, 6], [8, 10], [15, 18]] }], output: [{ kind: "spans", name: "joined", data: [[1, 6], [8, 10], [15, 18]] }], because: "1 to 3 and 2 to 6 share the time from 2 to 3, so they become 1 to 6. The others touch nothing.",
      check: { ask: "What do 1 to 4 and 4 to 5 become?", picture: [{ kind: "spans", name: "intervals", data: [[1, 4], [4, 5]] }], options: [{ text: "They stay as they are", wrong: "They meet at 4, and that counts as overlapping." }, { text: "1 to 5", wrong: "" }], why: "Touching at the ends is enough." },
    },
    steps: [
      {
        name: "Sort them first", sofar: "", next: "Any two of them could overlap, wherever they are in the list. We need an order that makes overlaps easy to spot.", when: "", picture: [{ kind: "spans", name: "as given", data: [[8, 10], [1, 3], [2, 6], [15, 18]] }],
        question: { ask: "What changes when you put them in order of where they start?", options: [{ text: "They can't overlap any more", wrong: "1 to 3 and 2 to 6 still do." }, { text: "Overlaps end up side by side", wrong: "" }, { text: "Nothing", wrong: "As they are, you would have to compare every pair." }],
        why: "Once sorted, one that overlaps comes straight after." }, build: { write: "Sort by the first number, and make an empty list for the answer.", hint: "sort takes a function that compares two of them.", shape: "intervals.sort((a, b) => ___);\nconst out = [];", code: m1, watch: ["intervals", "out"] },
      },
      {
        name: "Go through them", sofar: "They are in order of where they start, and there is an empty list for the answer.", next: "Now we go through them and build the answer. Let's first put every one in as it is.", when: "out.length === 1", picture: line,
        question: { ask: "Which one goes into the answer first?", options: [{ text: "The longest", wrong: "Length says nothing about overlaps." }, { text: "The one that starts first", wrong: "" }], why: "Nothing comes before it." }, build: { write: "Go through them and put each one in the answer.", hint: "", shape: "for (const [start, end] of intervals) {\n    out.push(___);\n}", code: m2, watch: ["out"] },
      },
      {
        name: "Join the overlaps", sofar: "The answer has every one in it, still overlapping.", next: "Each new one can only overlap the last one we put in, so that is the only one to compare it with.", when: "out.length === 1 && start === 2", picture: line,
        question: { ask: "1 to 3 is in, and 2 to 6 comes next. What should happen?", options: [{ text: "Make it 1 to 6", wrong: "" }, { text: "Make it 2 to 6", wrong: "Then you lose the part from 1 to 2." }, { text: "Keep both", wrong: "They overlap from 2 to 3." }],
        why: "It keeps the earlier start and the later end." }, build: { write: "When it starts before the last one ends, make the last one longer. If not, add it.", hint: "The new one can end inside the last one, so take the later end.", shape: "if (last && start <= ___) last[1] = Math.max(___, ___);\nelse out.push([start, end]);", code: m3, watch: ["out"] },
      },
    ],
  },
};

/** The lesson for Group Anagrams as it comes for Python: the same steps, and JavaScript only for the pictures. */
export const IN_PYTHON = (() => {
  const lesson = LESSONS["group-anagrams"] as { steps: { build: object | null }[] };
  const top = "class Solution(object):\n    def groupAnagrams(self, strs):\n";
  const own = [
    { shape: 'for word in strs:\n    label = "".join(___)\nreturn []', code: `${top}        for word in strs:\n            label = "".join(sorted(word))\n        return []` },
    { hint: "`setdefault` gives you the list for a label, and starts one if there is none.", shape: "groups = {}\nfor word in strs:\n    groups.setdefault(label, ___).___", code: `${top}        groups = {}\n        for word in strs:\n            label = "".join(sorted(word))\n            groups.setdefault(label, []).append(word)\n        return []` },
    { shape: "return groups.___", code: `${top}        groups = {}\n        for word in strs:\n            label = "".join(sorted(word))\n            groups.setdefault(label, []).append(word)\n        return list(groups.values())` },
  ];
  return { ...lesson, run: g3, steps: lesson.steps.map((s) => (s.build ? { ...s, build: { ...s.build, ...own.shift() } } : s)) };
})();

export const WRONG_WINDOW = w4.replace("Math.max(left, last.get(s[right]) + 1)", "last.get(s[right]) + 1");

export const PLAY = {
  phrases: [
    { text: "longest substring", say: "A substring is a stretch without gaps. “abc” counts, “abd” doesn't.", picture: [{ kind: "row", name: "s", data: "abcadb", range: [0, 2] }] },
    { text: "no character twice", say: "The second “a” would break it.", picture: [{ kind: "row", name: "s", data: "abca", marks: [{ at: [0, 3], tone: "bad" }] }] },
  ],
  try: { ask: "Tap the longest stretch without a repeat.", picture: [{ kind: "row", name: "s", data: "ddefd" }], answers: [[1, 2, 3], [2, 3, 4]], why: "“def” and “efd” are both three long, and either one is right.", nudge: "Look for a stretch where every letter is different." },
};
