/**
 * What Python's own types and modules offer, most used first. Each line is a name, a short note, and what a call
 * gives back, where A and B stand for what is inside (`A` is an item or a key, `B` a value) and `=` for the same type.
 * A line that starts with 3 is not in Python 2, which LeetCode calls "Python".
 */
export interface Member {
  name: string;
  note: string;
  gives: string;
  only3: boolean;
}

const read = (lines: string): Member[] =>
  lines.trim().split("\n").map((line) => {
    const only3 = line.trim().startsWith("3 ");
    const [name, note, gives = ""] = line.trim().replace(/^3 /, "").split("|").map((s) => s.trim());
    return { name, note, gives, only3 };
  });

const DICT = `
  get | value for a key, or a default | B
  items | every key with its value | iter[tuple[A, B]]
  keys | every key | iter[A]
  values | every value | iter[B]
  pop | removes a key, gives its value | B
  setdefault | value for a key, set if missing | B
  update | adds or replaces from another dict
  popitem | removes and gives the last pair | tuple[A, B]
  copy | a copy | =
  clear | removes everything
  fromkeys | new dict from a list of keys | =
`;
const DEQUE = `
  append | adds to the right end
  popleft | removes and gives the first item | A
  appendleft | adds to the left end
  pop | removes and gives the last item | A
  extend | adds many to the right end
  extendleft | adds many to the left end
  rotate | moves items round by n steps
  count | how many times an item appears | int
  remove | removes the first match
  reverse | turns it round in place
  clear | removes everything
  3 index | where an item is | int
  3 insert | adds at a position
  3 copy | a copy | =
`;
const SET = `
  add | adds an item
  remove | removes an item, error if missing
  discard | removes an item if it is there
  pop | removes and gives any item | A
  union | everything in either | =
  intersection | only what is in both | =
  difference | only what is not in the other | =
  symmetric_difference | what is in just one of them | =
  issubset | is all of it in the other? | bool
  issuperset | does it hold all of the other? | bool
  isdisjoint | do they share nothing? | bool
  update | adds many items
  intersection_update | keeps only what is in both
  difference_update | removes what is in the other
  copy | a copy | =
  clear | removes everything
`;

/** What comes after a dot, for each type. */
export const MEMBERS: Record<string, Member[]> = {
  dict: read(DICT),
  defaultdict: read(DICT),
  OrderedDict: read(`${DICT.trimEnd()}\n  3 move_to_end | moves a key to the end`),
  Counter: read(`
    most_common | items with the highest counts | list[tuple[A, B]]
    elements | each item, as often as it was counted | iter[A]
    subtract | takes counts away
    3 total | sum of all counts | int
    ${DICT.trim().split("\n").filter((l) => !/^\s*fromkeys/.test(l)).join("\n")}
  `),
  list: read(`
    append | adds to the end
    pop | removes and gives the last item | A
    sort | sorts in place
    reverse | turns it round in place
    insert | adds at a position
    extend | adds every item of another list
    remove | removes the first match
    index | where an item is, error if missing | int
    count | how many times an item appears | int
    3 copy | a copy | =
    3 clear | removes everything
  `),
  deque: read(DEQUE),
  set: read(SET),
  frozenset: read(SET.trim().split("\n").filter((l) => !/ (removes|adds|keeps)/.test(l)).join("\n")),
  tuple: read(`
    count | how many times an item appears | int
    index | where an item is, error if missing | int
  `),
  str: read(`
    split | cuts it into a list | list[str]
    join | glues a list, with this between | str
    lower | all small letters | str
    upper | all capitals | str
    strip | without spaces at the ends | str
    replace | swaps one piece for another | str
    count | how many times a piece appears | int
    find | where a piece starts, or -1 | int
    index | where a piece starts, error if missing | int
    startswith | does it start with this? | bool
    endswith | does it end with this? | bool
    isalnum | only letters and digits? | bool
    isalpha | only letters? | bool
    isdigit | only digits? | bool
    islower | only small letters? | bool
    isupper | only capitals? | bool
    isspace | only spaces? | bool
    format | fills in the {} places | str
    lstrip | without spaces at the start | str
    rstrip | without spaces at the end | str
    rfind | where the last match starts, or -1 | int
    rsplit | cuts it, starting from the end | list[str]
    splitlines | cuts it into lines | list[str]
    partition | cuts it in three at the first match | tuple[str, str, str]
    capitalize | first letter large, rest small | str
    title | every word with a capital | str
    swapcase | small to capital and back | str
    zfill | zeros in front, up to a length | str
    center | spaces on both sides | str
    ljust | spaces after, up to a length | str
    rjust | spaces in front, up to a length | str
    translate | swaps letters using a table | str
    3 removeprefix | without this at the start | str
    3 removesuffix | without this at the end | str
    3 isnumeric | only number characters? | bool
    encode | as bytes
  `),
  int: read(`
    bit_length | how many bits it needs | int
    3 bit_count | how many bits are 1 | int
  `),
  float: read(`
    is_integer | is it a whole number? | bool
  `),
  ListNode: read(`
    val | the value here | int
    next | the next node, or None | ListNode
  `),
  TreeNode: read(`
    val | the value here | int
    left | the left child, or None | TreeNode
    right | the right child, or None | TreeNode
  `),
};

/** What each module offers. Here `A` is an item of the first thing passed in. */
export const MODULES: Record<string, Member[]> = {
  collections: read(`
    Counter | counts things
    defaultdict | dict with a starting value
    deque | queue, fast at both ends
    OrderedDict | dict that can reorder its keys
    namedtuple | small type with named fields
  `),
  heapq: read(`
    heappush | adds an item to a heap
    heappop | removes and gives the smallest | A
    heapify | turns a list into a heap in place
    heappushpop | adds one, then removes the smallest | A
    heapreplace | removes the smallest, then adds one | A
    nlargest | the n largest | list
    nsmallest | the n smallest | list
    merge | joins sorted lists | iter[A]
  `),
  math: read(`
    3 inf | larger than every number | float
    sqrt | square root | float
    floor | rounds down | int
    ceil | rounds up | int
    3 gcd | largest number that divides both | int
    3 lcm | smallest number both divide | int
    3 isqrt | square root, rounded down | int
    log | logarithm | float
    3 log2 | logarithm, base 2 | float
    log10 | logarithm, base 10 | float
    pow | to the power of | float
    3 prod | everything multiplied | int
    3 comb | ways to choose k from n | int
    3 perm | ways to order k from n | int
    factorial | 1 times 2 times 3, up to n | int
    fabs | without the minus sign | float
    hypot | length of the long side | float
    pi | 3.14159 | float
  `),
  bisect: read(`
    bisect_left | first place it fits in a sorted list | int
    bisect_right | last place it fits in a sorted list | int
    insort | adds it to a sorted list, in order
    insort_left | the same, before equal items
    bisect | the same as bisect_right | int
  `),
  itertools: read(`
    combinations | every choice of k items | iter[tuple[A]]
    permutations | every order | iter[tuple[A]]
    product | every pairing | iter[tuple[A]]
    3 accumulate | running totals | iter[A]
    chain | one after the other | iter
    groupby | groups equal neighbours | iter
    count | counts up without end | iter[int]
    cycle | repeats without end | iter[A]
    repeat | the same thing again and again | iter
    3 zip_longest | pairs, filling the gaps | iter
    3 pairwise | every item with the next one | iter[tuple[A, A]]
    islice | a slice of anything | iter[A]
  `),
  functools: read(`
    3 lru_cache | remembers earlier results
    3 cache | remembers every result
    reduce | folds a list into one value
    cmp_to_key | sorts with your own comparison
    partial | fills in some arguments early
  `),
  string: read(`
    ascii_lowercase | a to z | str
    ascii_uppercase | A to Z | str
    ascii_letters | a to z and A to Z | str
    digits | 0 to 9 | str
    punctuation | marks such as ! and ? | str
  `),
  random: read(`
    randint | a whole number between two others | int
    choice | one item | A
    shuffle | mixes a list in place
    random | a number from 0 up to 1 | float
    sample | k different items | list
    randrange | a number from a range | int
  `),
};

/** Built in, or brought in by LeetCode. For functions, `A` is an item of the first thing passed in. */
export const GLOBALS = read(`
  len | how many items | int
  range | whole numbers in a row | iter[int]
  enumerate | each item with its position | iter[tuple[int, A]]
  sorted | a new sorted list | list[A]
  max | the largest | A
  min | the smallest | A
  sum | everything added up | int
  set | holds each thing once
  dict | keys with values
  list | items in order
  str | text
  int | whole number
  float | number with decimals
  bool | True or False
  tuple | fixed group of items
  zip | walks lists side by side
  abs | without the minus sign | int
  reversed | from the end to the start | iter[A]
  ord | number of a letter | int
  chr | letter for a number | str
  map | runs a function on each item | iter
  filter | keeps items that pass a test | iter[A]
  any | is at least one true? | bool
  all | are they all true? | bool
  print | shows it in the output
  isinstance | is it of this type? | bool
  divmod | result and what is left over | tuple[int, int]
  pow | to the power of | int
  round | to the nearest | int
  bin | in ones and zeros, as text | str
  next | the next item | A
  iter | walks through items | iter[A]
  frozenset | set that can't change
  type | what kind of thing it is
  super | the class above
  hash | number made from a value | int
  Counter | counts things
  defaultdict | dict with a starting value
  deque | queue, fast at both ends
  OrderedDict | dict that can reorder its keys
  True | yes
  False | no
  None | nothing
  3 List | type of a list
  3 Dict | type of a dict
  3 Optional | type that can be None
  3 lru_cache | remembers earlier results
  3 cache | remembers every result
`);
/** Python 2 only. */
export const GLOBALS_2 = read(`
  xrange | range that saves memory | iter[int]
  reduce | folds a list into one value
`);

export const KEYWORDS =
  "return if else elif for in while and or not is break continue pass def class lambda import from as with try except finally raise yield del global nonlocal assert".split(" ");
/** The ones that can come in the middle of a line. */
export const INSIDE = new Set(["if", "else", "for", "in", "and", "or", "not", "is", "lambda", "from", "as"]);

/** Whole statements, only offered at the start of a line. They stop at the syntax. */
export const SNIPPETS: [label: string, note: string, text: string][] = [
  ["for x in", "each item", "for ${x} in ${items}:\n\t${}"],
  ["for i in range", "count up from 0", "for ${i} in range(${n}):\n\t${}"],
  ["for i, x in enumerate", "each item with its position", "for ${i}, ${x} in enumerate(${items}):\n\t${}"],
  ["if", "when something is true", "if ${condition}:\n\t${}"],
  ["while", "as long as something is true", "while ${condition}:\n\t${}"],
  ["def", "a function", "def ${name}(${args}):\n\t${}"],
  ["class", "a type of your own", "class ${Name}:\n\tdef __init__(self${args}):\n\t\t${}"],
  ["try", "carry on after an error", "try:\n\t${}\nexcept ${Exception}:\n\t${pass}"],
];
