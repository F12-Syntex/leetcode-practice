export interface CodeError {
  /** The error on its own, such as "KeyError: 'a'", or all of it when it has no such line. */
  error: string;
  /** The line of your code it came from. */
  line: number | null;
  /** What it means in plain words. Empty when it isn't a known one. */
  means: string;
  /** The input it stopped on, when LeetCode says. */
  input: string;
}

type Meaning = [find: RegExp, say: (m: RegExpExecArray, source: string) => string];

/** The one name before a bracket on the line, such as `count` in `count[x] += 1`. */
const indexed = (source: string) => {
  const names = new Set([...source.matchAll(/([\w.]+)\[/g)].map((m) => m[1]));
  return names.size === 1 ? `\`${[...names][0]}\`` : "";
};

/** Says what happened, and never what to write instead. The first that fits is used. */
const MEANINGS: Meaning[] = [
  [/KeyError: (.+)/, (m, s) => `The line looks up \`${m[1]}\` in ${indexed(s) || "a dictionary"}, but nothing has been saved under \`${m[1]}\` yet. Python stops instead of guessing a value.`],
  [/IndexError: (list|string|tuple|list assignment) index out of range/, (m, s) => `The line uses a position that ${indexed(s) || `the ${m[1].split(" ")[0]}`} doesn't have. Positions start at 0, so the last one is the length minus 1.`],
  [/IndexError: pop from (?:an )?empty/, () => "The line takes an item out, but there is nothing left in there to take."],
  [/UnboundLocalError: .*?'(\w+)'/, (m) => `The line uses \`${m[1]}\` before it has a value inside this function.`],
  [/NameError: .*?'(\w+)'/, (m) => `Python doesn't know the name \`${m[1]}\`. It isn't set before this line, or it's spelled differently somewhere.`],
  [/'NoneType' object/, () => "Something on this line is `None`, which means it has no value, and the line uses it as if it had one."],
  [/AttributeError: '?(\w+)'? object has no attribute '(\w+)'/, (m) => `The line uses \`.${m[2]}\` on a value of type \`${m[1]}\`, and that type doesn't have it.`],
  [/TypeError: unsupported operand type\(s\) for (\S+): '(\w+)' and '(\w+)'/, (m) => `The line uses \`${m[1]}\` on a value of type \`${m[2]}\` and one of type \`${m[3]}\`. Those two can't be put together that way.`],
  [/TypeError: '(\w+)' object is not (iterable|callable|subscriptable)/, (m) => `One value on this line is of type \`${m[1]}\`, and the line ${{ iterable: "loops over it", callable: "calls it like a function", subscriptable: "uses square brackets on it" }[m[2]]}. That type can't do that.`],
  [/TypeError: unhashable type: '(\w+)'/, (m) => `The line uses a value of type \`${m[1]}\` as a key or puts it in a set. Only values that can't change are allowed there.`],
  [/TypeError: .*takes .*argument/, () => "The line calls a function with more or fewer values than the function asks for."],
  [/ZeroDivisionError/, () => "The line divides by a number that is 0 at that moment."],
  [/ValueError: (.+)/, () => "A value on this line is of the right type, but it isn't one that can be used here."],
  [/RecursionError|maximum recursion depth|Maximum call stack|StackOverflowError/, () => "The function keeps calling itself and never reaches a point where it stops."],
  [/IndentationError|TabError/, () => "The spaces at the start of this line don't match the lines around it. In Python they say which lines belong together."],
  [/SyntaxError/, () => "The code couldn't start, because something is missing or out of place on this line or just before it."],
  [/Cannot (?:read|set) propert(?:y|ies) (?:'[^']*' )?of (undefined|null)/, (m) => `Something on this line is \`${m[1]}\`, which means it has no value, and the line uses it as if it had one.`],
  [/ReferenceError: Cannot access '(\w+)' before/, (m) => `The line uses \`${m[1]}\` before the line that makes it has run.`],
  [/ReferenceError: (\w+) is not defined/, (m) => `Nothing called \`${m[1]}\` exists here. It was never made, or it's spelled differently somewhere.`],
  [/TypeError: (.+?) is not a function/, (m) => `The line calls \`${m[1]}\` like a function, and it isn't one.`],
  [/TypeError: (.+?) is not iterable/, (m) => `The line goes over \`${m[1]}\` one item at a time, and it isn't something you can do that with.`],
  [/Assignment to constant/, () => "The line gives a new value to something made with `const`, which can only be set once."],
  [/NullPointerException|null pointer/, () => "Something on this line is `null`, which means it has no value, and the line uses it as if it had one."],
  [/OutOfBounds|out of range|heap-buffer-overflow/, () => "The line uses a position that isn't there. Positions start at 0, so the last one is the length minus 1."],
  [/Time Limit Exceeded|never ends/, () => "It ran for too long and was stopped. Either a loop never ends, or there is too much work for an input this big."],
  [/Memory Limit Exceeded|MemoryError/, () => "It used more memory than it's allowed to."],
];

/** Takes an error as LeetCode or the browser gives it apart. LeetCode's has the lines of its own code in it too. */
export function explainError(detail: string, code: string): CodeError {
  const [raw, input = ""] = detail.split("\n\nInput:\n");
  const lines = code.split("\n");
  const line = [...raw.matchAll(/\bline (\d+)/gi)].map((m) => Number(m[1])).find((n) => n >= 1 && n <= lines.length) ?? null;
  const own = /^\s*(?:[\w.]*(?:Error|Exception)\b.*)$/m.exec(raw)?.[0].trim();
  const error = own ?? raw.trim();
  for (const [find, say] of MEANINGS) {
    const m = find.exec(error);
    if (m) return { error, line, means: say(m, line ? lines[line - 1] : ""), input: input.trim() };
  }
  return { error, line, means: "", input: input.trim() };
}
