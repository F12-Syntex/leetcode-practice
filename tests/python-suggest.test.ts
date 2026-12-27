import { CompletionContext, type CompletionResult } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import { describe, expect, test } from "vitest";
import { languageSupport } from "@/components/code/languages";
import type { Signature } from "@/lib/types";

const anagram: Signature = { name: "isAnagram", params: [{ name: "s", type: "string" }, { name: "t", type: "string" }], returns: "boolean", isClass: false };

/** What is offered at the `|`, best first. */
async function offered(marked: string, { lang = "python3", signature = null as Signature | null, explicit = false } = {}) {
  const at = marked.indexOf("|");
  const state = EditorState.create({ doc: marked.replace("|", ""), extensions: await languageSupport(lang, signature) });
  const sources = state.languageDataAt<(c: CompletionContext) => CompletionResult | null>("autocomplete", at);
  const typed = /\w*$/.exec(marked.slice(0, at))![0];
  return sources
    .flatMap((s) => s(new CompletionContext(state, at, explicit))?.options ?? [])
    .filter((o) => o.label.startsWith(typed))
    .sort((a, b) => (b.boost ?? 0) - (a.boost ?? 0));
}
const names = async (...a: Parameters<typeof offered>) => (await offered(...a)).map((o) => o.label);

const method = (body: string, params = "self, s, t") => `class Solution(object):\n    def isAnagram(${params}):\n${body.split("\n").map((l) => `        ${l}`).join("\n")}\n`;

/** The first suggestion tells the types apart. */
const FIRST = { dict: "get", list: "append", str: "split", set: "add", deque: "append", Counter: "most_common", int: "bit_length", TreeNode: "val" };

describe("after a dot", () => {
  test("a dictionary called dict offers what a dictionary can do", async () => {
    const got = await names(method("dict = {}\nfor i in s:\n    dict.|"));
    expect(got.slice(0, 5)).toEqual(["get", "items", "keys", "values", "pop"]);
    expect(got.filter((n) => n.startsWith("_"))).toEqual([]);
    expect(got).not.toContain("append");
  });

  test.each<[string, keyof typeof FIRST]>([
    ["x = []\nx.|", "list"],
    ["x = set()\nx.|", "set"],
    ["x = 'a'\nx.|", "str"],
    ["''.|", "str"],
    ["x = Counter(s)\nx.|", "Counter"],
    ["x = collections.Counter(s)\nx.|", "Counter"],
    ["x = collections.deque([1])\nx.|", "deque"],
    ["x = defaultdict(list)\nx['a'].|", "list"],
    ["x = {'a': []}\nx['a'].|", "list"],
    ["x = {}\nx['a'] = []\nx['a'].|", "list"],
    ["x = {}\nfor k, v in x.items():\n    pass\nx['a'] = set()\nfor k, v in x.items():\n    v.|", "set"],
    ["x = [[1], [2]]\nfor row in x:\n    row.|", "list"],
    ["for i, c in enumerate('ab'):\n    c.|", "str"],
    ["for a, b in zip('ab', [[1]]):\n    b.|", "list"],
    ["x = 'a b'.split()\nx.|", "list"],
    ["x = 'a b'.split()\nx[0].|", "str"],
    ["x = 'abc'[1:]\nx.|", "str"],
    ["x = sorted('ab')\nx.|", "list"],
    ["x = [c for c in 'ab']\nx[0].|", "str"],
    ["x = [c.| for c in 'ab']", "str"],
    ["a, b = {}, []\nb.|", "list"],
    ["x = y = []\nx.|", "list"],
    ["x = None\nx = {}\nx.|", "dict"],
    ["x = []\nx = {}\nx.|", "dict"],
    ["x = []\nx.append('a')\ny = x.pop()\ny.|", "str"],
    ["x = [] if s else None\nx.|", "list"],
    ["x = len(s)\nx.|", "int"],
    ["if x := {}:\n    x.|", "dict"],
    ["x = {1} | {2}\nx.|".replace("} | {", "} & {"), "set"],
    ["def go(node):\n    node.|\ngo([])", "list"],
    ["def make():\n    return {}\nx = make()\nx.|", "dict"],
    ["x = {}\nif x.|", "dict"],
    ["x = {}\nprint(x.|)", "dict"],
    ["x = {}\nx['a'] = x.|\ny = 1", "dict"],
  ])("%s", async (code, type) => {
    const got = await names(method(code));
    expect(got[0]).toBe(FIRST[type]);
    if (type === "deque") expect(got).toContain("popleft");
    if (type === "list") expect(got).not.toContain("popleft");
  });

  test("the problem's own parameters", async () => {
    expect((await names(method("s.|"), { signature: anagram }))[0]).toBe("split");
    expect((await names(method("for c in b:\n    c.|", "self, a, b"), { signature: anagram }))[0]).toBe("split");
    expect((await names(method("s.|", "self, s: List[int], t")))[0]).toBe("append");
    expect((await names(method('"""\n:type s: Optional[TreeNode]\n"""\ns.left.|')))[0]).toBe("val");
    const lists: Signature = { ...anagram, params: [{ name: "s", type: "character[][]" }, { name: "t", type: "list<string>" }] };
    expect((await names(method("s[0].|"), { signature: lists }))[0]).toBe("append");
    expect((await names(method("t[0].|"), { signature: lists }))[0]).toBe("split");
  });

  test("self offers what the class has", async () => {
    const got = await offered("class A:\n    def __init__(self):\n        self.seen = {}\n    def go(self):\n        self.|\n");
    expect(got.map((o) => [o.label, o.detail])).toEqual([["seen", "dict"], ["go", "your method"]]);
    expect((await names("class A:\n    def __init__(self):\n        self.seen = {}\n    def go(self):\n        self.seen.|\n"))[0]).toBe("get");
  });

  test("modules offer their own functions", async () => {
    expect((await names("heapq.|"))[0]).toBe("heappush");
    expect((await names("import heapq as h\nh.|"))[0]).toBe("heappush");
  });

  test("when the type can't be told, offers the usual methods and says whose they are", async () => {
    const got = await offered("def f(x):\n    x.|\n");
    expect(got.find((o) => o.label === "append")?.detail).toBe("list, deque");
    expect(got.some((o) => o.label.startsWith("_"))).toBe(false);
  });

  test("x = x.next doesn't go round for ever", async () => {
    expect(await names("def f(x):\n    while x:\n        x = x.next\n    x.|\n")).toContain("append");
  });

  test("Python 2 isn't offered what only Python 3 has", async () => {
    expect(await names("x = []\nx.|", { lang: "python" })).not.toContain("clear");
    expect(await names("x = []\nx.|")).toContain("clear");
  });

  test("nothing in text, comments or numbers", async () => {
    for (const code of ["x = 'a.|'", "# a.|", "x = 1.|"]) expect(await names(code), code).toEqual([]);
  });
});

describe("elsewhere", () => {
  test("your own names come first, with what they hold", async () => {
    const got = await offered(method("length = len(s)\nletters = {}\nletters['a'] = 1\nx = le|"));
    expect(got.map((o) => [o.label, o.detail])).toEqual([["length", "int"], ["letters", "dict[str, int]"], ["len", "how many items"]]);
  });
  test("a name you have taken isn't offered twice", async () => {
    expect((await names("dict = {}\nx = di|")).filter((n) => n === "dict")).toHaveLength(1);
  });
  test("keywords and built-ins, never the inner names", async () => {
    expect(await names("x = |", { explicit: true })).toEqual(expect.arrayContaining(["len", "sorted", "not", "lambda", "Counter"]));
    expect((await names("|", { explicit: true })).filter((n) => n.startsWith("_"))).toEqual([]);
  });
  test("whole statements only at the start of a line", async () => {
    expect(await names("fo|")).toContain("for i in range");
    expect(await names("x = [i fo|]")).toEqual(["for"]);
  });
  test("nothing while naming something new, or before anything is typed", async () => {
    for (const code of ["def fo|", "for i|", "for i, le|", "class S|", "x = |"]) expect(await names(code), code).toEqual([]);
    expect(await names("for i in ra|")).toEqual(["range", "random"]);
  });
  test("a class's names aren't offered bare inside its methods", async () => {
    expect(await names("class A:\n    def helper(self):\n        pass\n    def go(self):\n        he|\n")).not.toContain("helper");
  });
  test("what a module has, in an import", async () => {
    expect(await names("from collections import de|")).toEqual(["defaultdict", "deque"]);
  });
});
