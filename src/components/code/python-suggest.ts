import { snippetCompletion, type Completion, type CompletionContext, type CompletionResult } from "@codemirror/autocomplete";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { Text } from "@codemirror/state";
import type { Parser } from "@lezer/common";
import type { Signature } from "@/lib/types";
import { GLOBALS, GLOBALS_2, INSIDE, KEYWORDS, MEMBERS, MODULES, SNIPPETS, type Member } from "./python-names";
import { describe, PythonTypes, type Type } from "./python-types";

const WORD = /^\w*$/;
const NEW_NAME = /(^|[^\w.])(def|class|as)\s+\w*$|(^|[^\w.])for\s+(?:(?!\bin\b)[\w\s,(])*$/;

/** Suggestions for Python. `lang` is LeetCode's name for it: "python" is Python 2 and "python3" is Python 3. */
export function pythonSuggestions(parser: Parser, lang: string, signature: Signature | null) {
  const old = lang === "python";
  const has = (m: Member) => !(old && m.only3);
  const list = (members: Member[], top: number): Completion[] => members.filter(has).map((m, i) => ({ label: m.name, detail: m.note, boost: Math.max(top - i, -90) }));

  /** For when nothing in the code says what a variable is: what the usual types can do, and which of them can. */
  const anything = (() => {
    const kinds = new Map<string, string[]>();
    for (const type of ["list", "dict", "set", "str", "deque"]) for (const m of MEMBERS[type].filter(has)) kinds.set(m.name, [...(kinds.get(m.name) ?? []), type]);
    return [...kinds].map(([label, on]): Completion => ({ label, detail: on.join(", ") }));
  })();

  const keywords = KEYWORDS.filter((k) => !(old && k === "nonlocal")).map((label): Completion => ({ label, type: "keyword" }));
  const snippets = SNIPPETS.map(([label, detail, text], i) => snippetCompletion(text.replace("(self${args})", "(self)"), { label, detail, type: "keyword", boost: 30 - i }));
  const started = new Set(SNIPPETS.map(([label]) => label));
  const globals = [...list(GLOBALS, 20), ...(old ? list(GLOBALS_2, 0) : [])];
  const modules = Object.keys(MODULES).map((label): Completion => ({ label, detail: "module", boost: -20 }));

  function afterDot(types: PythonTypes, type: Type | null): Completion[] {
    if (!type) return anything;
    if (type.made) {
      return types.attributes(type.made).filter((a) => !a.name.startsWith("__")).map((a) => ({ label: a.name, detail: a.kind === "function" ? "your method" : describe(a.type()), boost: a.kind === "function" ? 0 : 1 }));
    }
    const members = types.members(type);
    return members.length || type.module ? list(members, 50) : anything;
  }

  return (context: CompletionContext): CompletionResult | null => {
    const { state, pos } = context;
    const word = context.matchBefore(/\w*$/)!;
    const line = state.doc.lineAt(pos);
    const before = state.sliceDoc(line.from, pos);
    const tree = ensureSyntaxTree(state, state.doc.length, 50) ?? syntaxTree(state);
    const inside = tree.resolveInner(pos, -1);
    if (/String|Comment/.test(inside.name) || /^\d/.test(word.text)) return null;
    const result = (options: Completion[]): CompletionResult | null => (options.length ? { from: word.from, options, validFor: WORD } : null);

    const from = /^\s*from\s+(\w+)\s+import\s+[\w\s,]*$/.exec(before);
    if (from) return result(Object.hasOwn(MODULES, from[1]) ? list(MODULES[from[1]], 50) : []);
    if (/^\s*(from|import)\s+\w*$/.test(before)) return result(modules);

    const spaces = /\s*$/.exec(state.sliceDoc(line.from, word.from))![0].length;
    const dot = word.from - spaces;
    if (state.sliceDoc(dot - 1, dot) === ".") {
      // With nothing after the dot yet, Python reads the next word as the name, even the "for" in [c. for c in s].
      const doc = word.text ? state.doc : state.doc.replace(pos, pos, Text.of(["x"]));
      const whole = word.text ? tree : parser.parse(doc.toString());
      const member = whole.resolveInner(dot, -1);
      if (member.name !== "." || member.parent?.name !== "MemberExpression" || !member.prevSibling || member.prevSibling.name === "Number") return null;
      const types = new PythonTypes(whole, doc, signature);
      return result(afterDot(types, types.infer(member.prevSibling)));
    }

    if ((!word.text && !context.explicit) || NEW_NAME.test(before)) return null;
    const types = new PythonTypes(tree, state.doc, signature);
    const mine = types.names(inside).filter((b) => !(b.name === word.text && b.from >= word.from && b.from <= pos));
    const taken = new Set(mine.map((b) => b.name));
    const atStart = !before.slice(0, word.from - line.from).trim();
    return result([
      ...mine.map((b): Completion => ({ label: b.name, detail: b.kind === "variable" ? describe(types.typeOf(b, inside)) : `your ${b.kind}`, boost: 60 })),
      ...(atStart ? [...snippets, ...keywords.filter((k) => k.label !== "for" && !started.has(k.label))] : keywords.filter((k) => INSIDE.has(k.label))),
      ...[...globals, ...modules].filter((g) => !taken.has(g.label)),
    ]);
  };
}
