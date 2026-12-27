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

type Answer = { meet: object; think: { code: string; run?: string; [k: string]: unknown }; make: { film: object; parts: { code: string; [k: string]: unknown }[] } };
const row = (name: string, data: unknown, more: object = {}) => ({ kind: "row", name, data, ...more });
const value = (name: string, data: unknown) => ({ kind: "value", name, data });

export const LESSONS: Record<string, Answer> = {
  "group-anagrams": {
    meet: {
      words: [],
      problem: {
        goal: "Put the words that are anagrams of each other into groups.", given: "A list of words.", wanted: "A list of groups. The order of the groups doesn't matter, and neither does the order inside one.",
        input: [row("six words go in", ["eat", "tea", "tan", "ate", "nat", "bat"])],
        output: [row("three groups come out", ["eat", "tea", "ate"]), row("", ["tan", "nat"]), row("", ["bat"])],
        hand: [
          { say: "Take “eat”. Its letters are one a, one e and one t. “tea” and “ate” have exactly those letters too, so the three go together.", picture: [row("", ["eat", "tea", "tan", "ate", "nat", "bat"], { marks: [{ at: [0, 1, 3] }] })] },
          { say: "Next is “tan”. Only “nat” has the same letters.", picture: [row("", ["eat", "tea", "tan", "ate", "nat", "bat"], { marks: [{ at: [2, 4] }, { at: [0, 1, 3], tone: "dim" }] })] },
          { say: "“bat” is left. No other word has a b, so it is a group by itself.", picture: [row("", ["eat", "tea", "tan", "ate", "nat", "bat"], { marks: [{ at: 5 }, { at: [0, 1, 2, 3, 4], tone: "dim" }] })] },
        ],
        check: { ask: "How many groups do these three words make?", picture: [row("", ["dog", "cat", "god"])], options: [{ text: "1", wrong: "“cat” has a c, and the other two don't." }, { text: "2", wrong: "" }, { text: "3", wrong: "“dog” and “god” use the same letters." }], why: "“dog” and “god” go together, and “cat” is alone." },
      },
    },
    think: {
      first: {
        name: "Compare every word with every other", how: "Take “eat” and check it against each of the other five words, letter by letter. Whatever matches joins its group. Then do the same for the next word that has no group yet.",
        picture: [row("“eat” is checked against all of these", ["eat", "tea", "tan", "ate", "nat", "bat"], { marks: [{ at: 0 }], pointers: [{ at: 0, label: "now" }] })],
        code: `var groupAnagrams = function(strs) {
    const groups = [];
    for (const word of strs) {
        const match = groups.find((g) => [...g[0]].sort().join("") === [...word].sort().join(""));
        if (match) match.push(word);
        else groups.push([word]);
    }
    return groups;
};`,
        time: "O(n² × k)", slow: "Each word is held against nearly all the others. With 10,000 words that is about 50 million comparisons, and most of them only find out that two words have nothing to do with each other.",
      },
      idea: {
        title: "Anagrams become the same word once you sort their letters", notice: "Put the letters of “eat” in alphabetical order and you get “aet”. Do the same to “tea” and “ate”, and you get “aet” both times. “tan” gives “ant”, which is different.",
        use: "So a word doesn't have to be compared with any other word. Sort its letters, and use the result as a label. Keep a hash map from each label to the words that have it, and add every word to the list under its label. This is called grouping by a key.",
        picture: [{ kind: "map", name: "sorted", data: { eat: "aet", tea: "aet", tan: "ant" }, marks: [{ at: ["eat", "tea"] }] }],
        terms: [{ word: "Hash map", means: "Keeps a value under a key, and finds it again in one step, however much is in it." }],
        check: { ask: "Which label does “nat” get?", picture: [value("word", "nat")], options: [{ text: "“tan”", wrong: "Those are its letters backwards. In alphabetical order, a comes first." }, { text: "“aet”", wrong: "That one is for “eat”, and “nat” has an n and no e." }, { text: "“ant”", wrong: "" }], why: "a, n, t is alphabetical order, and “tan” gets the same label." },
      },
      code: g3, run: "", input: '["eat","tea","tan","ate"]',
      cost: {
        time: "O(n × k log k)", timeWhy: "n is the number of words and k is the length of the longest one. Sorting the letters of one word takes k log k, and you do it once for each word.",
        space: "O(n × k)", spaceWhy: "The map holds every word once, and a label as long as the word.",
        traps: ["Using the list of sorted letters as the key. In JavaScript two lists are never equal, so every word would get a group of its own. Join them into a string first.", "Forgetting to start a new list when a label turns up for the first time."],
      },
    },
    make: {
      film: {
        picture: [row("strs", "=strs", { pointers: [{ at: "=strs.indexOf(word)", label: "word" }] }), { kind: "map", name: "groups", data: "=groups", marks: [{ at: "=label" }] }],
        says: [
          { line: 2, when: "", say: "We start with no groups at all." },
          { line: 4, when: "", say: "“{word}” with its letters in order is “{label}”." },
          { line: 5, when: "!groups.has(label) || groups.get(label).length === 0", say: "“{label}” is new, so it gets an empty list." },
          { line: 6, when: "groups.get(label).length > 1", say: "“{label}” is there already, so “{word}” joins the words it belongs with." },
          { line: 6, when: "", say: "“{word}” goes into that list." },
          { line: 8, when: "", say: "Every word is in its group. The lists are the answer, without the labels." },
        ],
      },
      parts: [
        { name: "Give every word a label", why: "Two words belong together when their labels are the same, so each word needs one.", write: "Go through the words. For each one, make its label. Return an empty list for now.", hint: "Split the word into letters, sort them, and join them up again.", shape: "for (const word of strs) {\n    const label = [...word].___.join(\"\");\n}\nreturn [];", code: g1, watch: ["label"] },
        { name: "Collect by label", why: "The map brings words with the same label together.", write: "Before the loop, make an empty map. In the loop, add the word to the list its label has in the map, and start that list if there isn't one.", hint: "Check if the map has the label before you add to its list.", shape: "if (!groups.has(label)) groups.set(label, ___);\ngroups.get(label).___;", code: g2, watch: ["groups"] },
        { name: "Return the groups", why: "The labels were only there to find the lists.", write: "Return the lists from the map, without their labels.", hint: "A map can give you just its values.", shape: "return [...groups.___];", code: g3, watch: [] },
      ],
    },
  },
  "number-of-islands": {
    meet: {
      words: [
        { word: "Island", means: "Squares of land that you can walk between by going up, down, left or right.", yes: { say: "One island: each square touches the next at a side.", picture: [{ kind: "grid", data: [["1", "1"], ["0", "1"]], marks: [{ at: [[0, 0], [0, 1], [1, 1]] }] }] }, no: { say: "Two islands: these only touch at a corner.", picture: [{ kind: "grid", data: [["1", "0"], ["0", "1"]], marks: [{ at: [[0, 0]] }, { at: [[1, 1]], tone: "good" }] }] } },
      ],
      problem: {
        goal: "Count the islands on a map.", given: "A grid of squares, where “1” is land and “0” is water.", wanted: "How many islands there are.",
        input: [{ kind: "grid", name: "grid", data: [["1", "1", "0"], ["0", "1", "0"], ["0", "0", "1"]] }], output: [value("islands", 2)],
        hand: [
          { say: "The square at the top left is land. From there you can walk right, and then down. Those three are one island.", picture: [{ kind: "grid", data: [["1", "1", "0"], ["0", "1", "0"], ["0", "0", "1"]], marks: [{ at: [[0, 0], [0, 1], [1, 1]] }] }] },
          { say: "The only land left is at the bottom right. It touches the first island at a corner, which doesn't count, so it is a second one.", picture: [{ kind: "grid", data: [["1", "1", "0"], ["0", "1", "0"], ["0", "0", "1"]], marks: [{ at: [[2, 2]] }] }] },
        ],
        check: { ask: "How many islands are here?", picture: [{ kind: "grid", data: [["1", "0", "1"], ["1", "1", "1"]] }], options: [{ text: "1", wrong: "" }, { text: "2", wrong: "The bottom row joins the left side to the right side." }], why: "You can walk from any of the land to all the rest." },
      },
    },
    think: {
      first: null,
      idea: {
        title: "When you find land, count it once and sink the whole island", notice: "Going over the grid square by square, you meet the first island at its top left corner. Its other two squares come later. If you count those too, you get 3 for one island.",
        use: "So as soon as you meet land, add one to the count and turn that whole island into water. To sink it, turn the square into “0” and do the same for the four squares around it, which do the same for theirs. This is called a flood fill, and going as far as you can before coming back is depth-first search.",
        picture: [{ kind: "grid", name: "found at the first square", data: [["1", "1", "0"], ["0", "1", "0"], ["0", "0", "1"]], marks: [{ at: [[0, 0]] }] }, { kind: "grid", name: "sunk before moving on", data: [["0", "0", "0"], ["0", "0", "0"], ["0", "0", "1"]] }],
        terms: [{ word: "Depth-first search", means: "Go to a neighbour, then on to its neighbours, and only come back when there is nowhere left to go." }],
        check: { ask: "You sink an island and carry on. When do you add one to the count again?", picture: [], options: [{ text: "At the next square of land", wrong: "" }, { text: "At the next row", wrong: "The next row can hold more of the same island, or nothing at all." }], why: "Everything from the first island is gone, so land you still meet belongs to a new one." },
      },
      code: i4, run: "", input: '[["1","1"],["0","1"]]',
      cost: { time: "O(rows × columns)", timeWhy: "Every square is looked at once by the loops. It can only be sunk once, and then its four neighbours are looked at.", space: "O(rows × columns)", spaceWhy: "If the whole map is land, the calls that wait for each other can be as many as there are squares.", traps: ["Counting the corners as neighbours, which joins islands that are apart.", "Checking the square after you read it. At the edge of the grid there is nothing to read, and the code stops with an error."] },
    },
    make: {
      film: {
        picture: map,
        says: [
          { line: 2, when: "", say: "Nothing is counted yet." },
          { line: 14, when: "", say: "Land that is still there means a new island, so the count goes to {count}." },
          { line: 5, when: "", say: "This square is sunk, so it can't be counted again." },
          { line: 19, when: "", say: "Every square was looked at. The answer is {count}." },
        ],
      },
      parts: [
        { name: "Visit every square", why: "An island can start anywhere, so you have to look everywhere.", write: "Go through each row, and each square in it. Return a count that starts at 0.", hint: "One loop inside another.", shape: "for (let r = 0; r < ___; r++) {\n    for (let c = 0; c < ___; c++) {\n    }\n}", code: i1, watch: ["count"] },
        { name: "Count land", why: "Meeting land is what makes the count go up.", write: "When the square is land, add one to the count.", hint: "Land is the text “1”, not the number.", shape: 'if (grid[r][c] === ___) {\n    count++;\n}', code: i2, watch: ["count"] },
        { name: "Sink a square", why: "Water is ignored, so a sunk square can't be counted twice.", write: "Write a function that turns one square of land into “0”, and call it after counting.", hint: "Return straight away when the square isn't land or isn't in the grid.", shape: 'const sink = (r, c) => {\n    if (___) return;\n    grid[r][c] = "0";\n};', code: i3, watch: ["grid"] },
        { name: "Sink the whole island", why: "Each square passes it on to its neighbours, until the island is gone.", write: "In the function, do the same for the squares below, above, right and left.", hint: "The function can call itself.", shape: "sink(r + 1, c);\n___;\n___;\n___;", code: i4, watch: ["grid"] },
      ],
    },
  },
  "reverse-linked-list": {
    meet: {
      words: [],
      problem: {
        goal: "Turn a linked list round, so that it runs from its last node to its first.", given: "The first node of a list, which is called the head.", wanted: "The node that is first once the list is turned round.",
        input: [{ kind: "list", name: "list", data: [1, 2, 3], pointers: [{ at: 0, label: "head" }] }], output: [{ kind: "list", name: "turned round", data: [3, 2, 1], pointers: [{ at: 0, label: "return this" }] }],
        hand: [
          { say: "In 1 → 2 → 3, node 3 has nothing after it. It has to come first now.", picture: [{ kind: "list", data: [1, 2, 3], marks: [{ at: 2 }] }] },
          { say: "Every arrow points the other way: 3 to 2, and 2 to 1. Node 1 ends up last, so it points at nothing.", picture: [{ kind: "list", data: [3, 2, 1], marks: [{ at: 2 }] }] },
        ],
        check: { ask: "Which node do you return for 5 → 8?", picture: [{ kind: "list", data: [5, 8] }], options: [{ text: "5", wrong: "5 comes last once it is turned round." }, { text: "8", wrong: "" }], why: "8 was at the end, so now it leads the list." },
      },
    },
    think: {
      first: { name: "Copy it into an array", how: "Walk along the list and put every value in an array: 1, 2, 3. Then go through the array from the back and make a new list out of it.", picture: [row("copied", [1, 2, 3])], code: "", time: "O(n)", slow: "It isn't slow, but it needs a second copy of everything. With a million nodes that is a million values and a million new nodes, only to change the direction of the arrows." },
      idea: {
        title: "Turn one arrow at a time, and remember both sides", notice: "To turn the list round you only have to change where each arrow points. But once node 1 no longer points at node 2, nothing leads to node 2 any more.",
        use: "So keep three things: the node before, the node you're at, and the node after. Save the one after, point your arrow at the one before, and move everything on by one.", picture: [{ kind: "list", name: "done", data: [1], pointers: [{ at: 0, label: "before" }] }, { kind: "list", name: "still to do", data: [2, 3], pointers: [{ at: 0, label: "now" }, { at: 1, label: "after" }] }], terms: [], check: null,
      },
      code: l3, run: "", input: "[1,2,3]",
      cost: { time: "O(n)", timeWhy: "n is the number of nodes, and you visit each one once.", space: "O(1)", spaceWhy: "Only three variables, however long the list is.", traps: ["Changing the arrow before saving the next node, which loses the rest of the list."] },
    },
    make: {
      film: { picture: chain, says: [{ line: 4, when: "", say: "We save the node after {head.val}, so that we don't lose it." }, { line: 5, when: "", say: "The arrow of {head.val} points back now." }, { line: 7, when: "", say: "We move on by one." }, { line: 9, when: "", say: "There is nothing left, so {before.val} is the new first node." }] },
      parts: [
        { name: "Start with nothing behind", why: "Node 1 ends up last, with nothing after it.", write: "Make a variable for the part that is already turned round, and return it.", hint: "Nothing is turned round yet.", shape: "let before = ___;\nreturn before;", code: l1, watch: ["before"] },
        { name: "Walk along the list", why: "You need a safe way to move on before you change any arrow.", write: "Loop while there is a node. Save the one after it, and move on to that one at the end.", hint: "Save head.next before anything else.", shape: "while (head) {\n    const after = ___;\n    head = ___;\n}", code: l2, watch: ["head"] },
        { name: "Turn the arrow round", why: "This is the actual work, and it's one arrow each time.", write: "Point the node at before, then make it the new before.", hint: "Two lines, between saving the next node and moving on.", shape: "head.next = ___;\nbefore = ___;", code: l3, watch: ["before"] },
      ],
    },
  },
  "longest-substring-without-repeating-characters": {
    meet: {
      words: [],
      problem: {
        goal: "Find the longest stretch of a string where no character comes up twice.", given: "A string.", wanted: "One number: how long that stretch is.",
        input: [row("s", "abcabcbb")], output: [value("answer", 3)],
        hand: [
          { say: "Start at the first letter and go right: a, b, c. The next letter is “a” again, so this stretch ends at three.", picture: [row("s", "abcabcbb", { range: [0, 2], marks: [{ at: 3, tone: "bad" }] })] },
          { say: "Start one later: b, c, a. Then “b” comes back, and it's three again.", picture: [row("s", "abcabcbb", { range: [1, 3], marks: [{ at: 4, tone: "bad" }] })] },
          { say: "No other place to start gets past three, so the answer is 3.", picture: [row("s", "abcabcbb", { range: [0, 2] })] },
        ],
        check: { ask: "What is the answer for “aab”?", picture: [row("s", "aab")], options: [{ text: "3", wrong: "The whole string has “a” in it twice." }, { text: "2", wrong: "" }, { text: "1", wrong: "“ab” at the end is two different letters." }], why: "“ab” has no repeat, and “aab” does." },
      },
    },
    think: {
      first: { name: "Try every place to start", how: "Start at each letter in turn and go right until one repeats. Remember the longest stretch you saw.", picture: [row("starting at the second letter", "abcabcbb", { range: [1, 3] })], code: "", time: "O(n²)", slow: "From “a” you read a, b, c. Then you start at “b” and read b and c all over again, although you already know that they are different." },
      idea: {
        title: "Keep the stretch, and only move its left end past the repeat", notice: "You have “abc” and the next letter is “a”. The only problem is the old “a” at the front. “bc” is still fine, so there is no need to read it again.",
        use: "So keep one stretch and make it longer to the right. Remember where you last saw each letter. When a letter comes back inside the stretch, move the left end to just past the old one. This is called a sliding window.",
        picture: [row("s", "abcabcbb", { range: [1, 3], pointers: [{ at: 1, label: "left" }, { at: 3, label: "right" }], marks: [{ at: 0, tone: "dim" }] })], terms: [{ word: "Hash map", means: "Here it keeps the last place of each letter, and finds it in one step." }],
        check: { ask: "The window is “cab” and the next letter is “a”. Where does the left end go?", picture: [row("s", "caba", { range: [0, 2] })], options: [{ text: "To the new “a”", wrong: "That throws away “b”, which is still fine to keep." }, { text: "To “b”", wrong: "" }], why: "Everything after the old “a” has no repeat in it." },
      },
      code: w4, run: "", input: '"abcadb"',
      cost: { time: "O(n)", timeWhy: "n is the length of the string. The right end goes over it once, and the left end only ever jumps forward.", space: "O(k)", spaceWhy: "k is how many different characters there are, and the map holds one place for each.", traps: ["Letting the left end go backwards. In “abba” the old “a” is already behind the window, so take the larger of the two places."] },
    },
    make: {
      film: {
        picture: window,
        says: [
          { line: 6, when: "last.has(s[right]) && last.get(s[right]) + 1 === left", say: "“{s[right]}” was in the window, so the left end jumps past the old one." },
          { line: 7, when: "", say: "We write down that “{s[right]}” was last seen at {right}." },
          { line: 8, when: "", say: "The window is {right - left + 1} long, and the best so far is {best}." },
          { line: 10, when: "", say: "That was the last letter. The answer is {best}." },
        ],
      },
      parts: [
        { name: "Keep the best so far", why: "The answer is one number that only grows.", write: "Make a variable for the best length so far, and return it at the end.", hint: "It starts at the answer for an empty string.", shape: "let best = ___;\nreturn best;", code: w1, watch: ["best"] },
        { name: "Remember where letters were", why: "That is how you notice a repeat, and know where to jump to.", write: "Go through the string, and save the position each letter was last seen at.", hint: "A Map from a letter to a position does this.", shape: "const last = new Map();\nfor (let right = 0; right < s.length; right++) {\n    last.set(___, ___);\n}", code: w2, watch: ["last"] },
        { name: "Jump past the repeat", why: "Everything after the old letter is still fine to keep.", write: "When the letter was seen before, move left to just past it. Left must never go backwards.", hint: "The old position may already be behind left, so take the larger of the two.", shape: "if (last.has(s[right])) left = Math.max(___, ___);", code: w3, watch: ["left"] },
        { name: "Measure the window", why: "Every window could be the longest one.", write: "At the end of each round, keep the longer of the best length and this window's length.", hint: "Both ends are part of the window.", shape: "best = Math.max(best, ___);", code: w4, watch: ["best"] },
      ],
    },
  },
};

const pyGroup = (rest: string) => `class Solution(object):\n    def groupAnagrams(self, strs):\n${rest}`;
const [pg1, pg2, pg3] = steps(
  pyGroup(`        for word in strs:\n            label = "".join(sorted(word))\n        return []`),
  pyGroup(`        groups = {}\n        for word in strs:\n            label = "".join(sorted(word))\n            groups.setdefault(label, []).append(word)\n        return []`),
  pyGroup(`        groups = {}\n        for word in strs:\n            label = "".join(sorted(word))\n            groups.setdefault(label, []).append(word)\n        return list(groups.values())`),
);
const pyAnagram = (rest: string) => `class Solution(object):\n    def isAnagram(self, s, t):\n${rest}`;
const [pa1, pa2, pa3] = steps(
  pyAnagram(`        if len(s) != len(t):\n            return False\n        return True`),
  pyAnagram(`        if len(s) != len(t):\n            return False\n        count = {}\n        for letter in s:\n            count[letter] = count.get(letter, 0) + 1\n        return True`),
  pyAnagram(`        if len(s) != len(t):\n            return False\n        count = {}\n        for letter in s:\n            count[letter] = count.get(letter, 0) + 1\n        for letter in t:\n            if count.get(letter, 0) == 0:\n                return False\n            count[letter] -= 1\n        return True`),
);
const G = LESSONS["group-anagrams"];

/** Lessons as they come for Python, where the pictures are taken from the Python code itself. */
export const IN_PYTHON: Record<string, Answer> = {
  "group-anagrams": {
    meet: G.meet,
    think: { ...G.think, code: pg3, first: { ...(G.think.first as object), code: pyGroup(`        groups = []\n        for word in strs:\n            for group in groups:\n                if sorted(group[0]) == sorted(word):\n                    group.append(word)\n                    break\n            else:\n                groups.append([word])\n        return groups`) } },
    make: {
      film: {
        ...G.make.film,
        says: [
          { line: 3, when: "", say: "We start with no groups at all." },
          { line: 5, when: "", say: "“{word}” with its letters in order is “{label}”." },
          { line: 6, when: "groups[label].length > 1", say: "“{label}” is there already, so “{word}” joins the words it belongs with." },
          { line: 6, when: "", say: "“{label}” is new, so “{word}” starts a group." },
          { line: 7, when: "", say: "Every word is in its group. The lists are the answer, without the labels." },
        ],
      },
      parts: G.make.parts.map((p, i) => ({ ...p, ...[
        { shape: 'for word in strs:\n    label = "".join(___)\nreturn []', code: pg1 },
        { hint: "`setdefault` gives you the list for a label, and starts one if there is none.", shape: "groups = {}\nfor word in strs:\n    groups.setdefault(label, ___).___", code: pg2 },
        { shape: "return groups.___", code: pg3 },
      ][i] })),
    },
  },
  "valid-anagram": {
    meet: {
      words: [],
      problem: {
        goal: "Say if one word is an anagram of the other.", given: "Two words, s and t.", wanted: "True if t uses exactly the letters of s, each as often, and false if not.",
        input: [row("s", "anagram"), row("t", "nagaram")], output: [value("answer", "true")],
        hand: [
          { say: "Count the letters of “anagram”: three times a, and n, g, r and m once each.", picture: [{ kind: "map", name: "in s", data: { a: 3, n: 1, g: 1, r: 1, m: 1 } }] },
          { say: "Do the same for “nagaram”. It has three times a, and n, g, r and m once each.", picture: [{ kind: "map", name: "in t", data: { n: 1, a: 3, g: 1, r: 1, m: 1 } }] },
          { say: "Both counts are the same, so the answer is true. The order of the letters never came into it.", picture: [] },
        ],
        check: { ask: "Is “aab” an anagram of “abb”?", picture: [row("s", "aab"), row("t", "abb")], options: [{ text: "Yes", wrong: "They use the same two letters, but not as often. “aab” has two a's, and “abb” has one." }, { text: "No", wrong: "" }], why: "How often a letter is used counts, not only which letters there are." },
      },
    },
    think: {
      first: { name: "Sort both words", how: "Put the letters of both words in alphabetical order. “anagram” and “nagaram” both become “aaagmnr”, and then you only compare the two.", picture: [row("s, sorted", "aaagmnr"), row("t, sorted", "aaagmnr")], code: pyAnagram("        return sorted(s) == sorted(t)"), time: "O(n log n)", slow: "Sorting works out the exact order of all the letters. But you don't need an order, only how many of each there are." },
      idea: {
        title: "Count the letters of one word, and use them up with the other", notice: "“anagram” has three a's. “nagaram” needs three a's too, no more and no fewer. If the words are equally long and t never runs out of a letter, the counts have to be the same.",
        use: "So go over s and count each letter. Then go over t and take one off for each letter. If a letter has none left, t uses it too often and the answer is false. This is called a frequency count.",
        picture: [{ kind: "map", name: "counted from s", data: { a: 3, n: 1, g: 1, r: 1, m: 1 } }], terms: [{ word: "Hash map", means: "Keeps a number for each letter, and finds it in one step. In Python it's a dictionary." }],
        check: { ask: "s is “rat” and t is “car”. At which letter of t does it stop?", picture: [{ kind: "map", name: "counted from s", data: { r: 1, a: 1, t: 1 } }, row("t", "car")], options: [{ text: "c", wrong: "" }, { text: "a", wrong: "It stops before that, because there is a letter that was never counted." }, { text: "r", wrong: "“rat” has an r, so that one is fine." }], why: "There is no c in “rat”, so there is nothing to take off." },
      },
      code: pa3, run: "", input: '"noon"\n"onon"',
      cost: { time: "O(n)", timeWhy: "n is the length of a word. You go over each word once, and every letter takes one step.", space: "O(1)", spaceWhy: "There are at most 26 letters to count, however long the words are.", traps: ["Leaving out the check for the length. “ab” would then pass as an anagram of “abc”, because nothing ever runs out."] },
    },
    make: {
      film: {
        picture: [row("s", "=s"), row("t", "=t"), { kind: "map", name: "letters left", data: "=count", marks: [{ at: "=letter" }] }],
        says: [
          { line: 3, when: "", say: "Both words have {s.length} letters, so they could be anagrams." },
          { line: 7, when: "", say: "“{letter}” in s. That makes {count[letter]} so far." },
          { line: 11, when: "", say: "t uses one “{letter}”. There are {count[letter]} left." },
          { line: 12, when: "", say: "t never ran out of a letter, so the answer is true." },
        ],
      },
      parts: [
        { name: "Compare the lengths", why: "Words of different lengths can never match, and the last step relies on it.", write: "Return false when the words aren't equally long. Return true at the end for now.", hint: "`len` gives the length of a word.", shape: "if ___:\n    return False\nreturn True", code: pa1, watch: [] },
        { name: "Count the first word", why: "These are the letters that t can use.", write: "Make an empty dictionary, and go over s to count each letter.", hint: "`get` can give 0 for a letter that isn't there yet.", shape: "count = {}\nfor letter in s:\n    count[letter] = ___ + 1", code: pa2, watch: ["count"] },
        { name: "Use the letters up", why: "If one runs out, t uses it too often.", write: "Go over t. When a letter has none left, return false. Otherwise take one off.", hint: "A letter that was never counted has none left either.", shape: "for letter in t:\n    if ___:\n        return False\n    count[letter] ___", code: pa3, watch: ["count"] },
      ],
    },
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
