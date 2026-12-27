import type { Text } from "@codemirror/state";
import type { SyntaxNode, Tree } from "@lezer/common";
import type { Signature } from "@/lib/types";
import { GLOBALS, GLOBALS_2, MEMBERS, MODULES, type Member } from "./python-names";

/** What a value is: a name such as `dict`, and what is inside when that is known. */
export interface Type {
  name: string;
  args: (Type | null)[];
  /** The class in the code this is one of. */
  made?: SyntaxNode;
  /** It is a module, not a value. */
  module?: boolean;
}

export interface Binding {
  name: string;
  kind: "variable" | "function" | "class" | "module";
  /** From here on it is set. */
  from: number;
  type: () => Type | null;
}

const of = (name: string, ...args: (Type | null)[]): Type => ({ name, args });
const INT = of("int");
const STR = of("str");
const BOOL = of("bool");

/** Other names for the same types: from `typing`, and from LeetCode's own descriptions. */
const SAME: Record<string, string> = {
  List: "list", Dict: "dict", Set: "set", FrozenSet: "frozenset", Tuple: "tuple", Deque: "deque", DefaultDict: "defaultdict",
  Iterable: "iter", Iterator: "iter", Sequence: "list", string: "str", character: "str", unicode: "str", integer: "int", long: "int", double: "float", boolean: "bool",
};
const PAIRS = new Set(["dict", "defaultdict", "OrderedDict", "Counter"]);
const ITEMS = new Set(["list", "deque", "set", "frozenset", "iter"]);
const NEW = new Set([...PAIRS, ...ITEMS, "tuple"]);

/** Reads `List[int]`, `Optional[TreeNode]`, `integer[][]` or `list<string>`. */
export function readType(text: string, inside: (Type | null)[] = []): Type | null {
  const words = text.replace(/</g, "[").replace(/>/g, "]").match(/[\w.]+|\[\]|[[\],|]/g) ?? [];
  let at = 0;
  const one = (): Type | null => {
    const word = words[at++]?.split(".").pop() ?? "";
    let args: (Type | null)[] = [];
    if (words[at] === "[") {
      at++;
      while (at < words.length && words[at] !== "]") {
        args.push(one());
        if (words[at] === ",") at++;
      }
      at++;
    }
    let type: Type | null;
    if (word === "A") type = inside[0] ?? null;
    else if (word === "B") type = inside[1] ?? null;
    else if (word === "Optional" || word === "Union") type = args.find(Boolean) ?? null;
    else if (!word || word === "None" || word === "Any" || word === "void") type = null;
    else {
      const name = Object.hasOwn(SAME, word) ? SAME[word] : word;
      if (name === "Counter" && args.length < 2) args = [args[0] ?? null, INT];
      type = of(name, ...args);
    }
    while (words[at] === "[]") {
      at++;
      type = of("list", type);
    }
    if (words[at] === "|") {
      at++;
      const other = one();
      type ??= other;
    }
    return type;
  };
  return one();
}

/** Such as `dict[str, int]`. */
export function describe(type: Type | null): string {
  if (!type || type.module) return "";
  const name = type.name === "iter" ? "items" : type.name;
  const args = type.args.map(describe);
  return args.length && args.every(Boolean) ? `${name}[${args.join(", ")}]` : name;
}

/** What you get by looping over it. */
function item(type: Type | null): Type | null {
  if (!type) return null;
  if (type.name === "str") return STR;
  return PAIRS.has(type.name) || ITEMS.has(type.name) || type.name === "tuple" ? (type.args[0] ?? null) : null;
}

const kids = (n: SyntaxNode): SyntaxNode[] => {
  const out: SyntaxNode[] = [];
  for (let c = n.firstChild; c; c = c.nextSibling) out.push(c);
  return out;
};
const MARKS = new Set(["(", ")", "[", "]", "{", "}", ",", "*", "**", "Comment"]);
const values = (nodes: SyntaxNode[]) => nodes.filter((n) => !MARKS.has(n.name));
const isScope = (n: SyntaxNode) => /^(FunctionDefinition|ClassDefinition|LambdaExpression|Script)$|ComprehensionExpression$/.test(n.name);

/** Works out what the names in some Python hold, by reading the code. It never runs it. */
export class PythonTypes {
  private readonly found = new Map<number, Binding[]>();
  /** What is being worked out now, so `x = x.next` can't go round for ever. */
  private readonly busy = new Set<string>();
  private readonly given: Map<string, Member>;

  constructor(
    private readonly tree: Tree,
    private readonly doc: Text,
    /** What LeetCode says the problem's function is given. */
    private readonly signature: Signature | null,
  ) {
    this.given = new Map([...GLOBALS, ...GLOBALS_2].map((m) => [m.name, m]));
  }

  private text = (n: SyntaxNode) => this.doc.sliceString(n.from, n.to);

  private once<T>(key: string, work: () => T | null): T | null {
    if (this.busy.has(key) || this.busy.size > 60) return null;
    this.busy.add(key);
    try {
      return work();
    } finally {
      this.busy.delete(key);
    }
  }

  /** The scopes a name is looked up in, nearest first. Methods don't see the names in their class. */
  private scopes(at: SyntaxNode): SyntaxNode[] {
    const out: SyntaxNode[] = [];
    let inFunction = false;
    for (let n: SyntaxNode | null = at; n; n = n.parent) {
      if (!isScope(n) || (n.name === "ClassDefinition" && inFunction)) continue;
      if (n.name === "FunctionDefinition") inFunction = true;
      out.push(n);
    }
    return out;
  }

  /** Every name that can be used at a place, nearest first and each one once. */
  names(at: SyntaxNode): Binding[] {
    const out = new Map<string, Binding>();
    for (const scope of this.scopes(at)) for (const b of this.bindings(scope)) if (!out.has(b.name)) out.set(b.name, b);
    return [...out.values()];
  }

  private bindings(scope: SyntaxNode): Binding[] {
    const known = this.found.get(scope.from);
    if (known && scope.name !== "Script") return known;
    const out: Binding[] = [];
    if (scope.name !== "Script") this.found.set(scope.from, out);
    const add = (n: SyntaxNode, from: number, type: () => Type | null, kind: Binding["kind"] = "variable") => out.push({ name: this.text(n), kind, from, type });

    if (scope.name === "FunctionDefinition" || scope.name === "LambdaExpression") this.params(scope, add);
    if (scope.name.endsWith("ComprehensionExpression")) this.loops(scope, add);

    const walk = (n: SyntaxNode) => {
      for (const c of kids(n)) {
        if (c.name === "FunctionDefinition" || c.name === "ClassDefinition") {
          const id = c.getChild("VariableName");
          const isClass = c.name === "ClassDefinition";
          if (id) add(id, id.from, () => null, isClass ? "class" : "function");
          continue;
        }
        if (isScope(c)) continue;
        if (c.name === "AssignStatement") this.assigned(c, add);
        else if (c.name === "ForStatement") this.loops(c, add);
        else if (c.name === "NamedExpression") {
          const [id, , value] = kids(c);
          if (id && value) add(id, value.to, () => this.infer(value));
        } else if (c.name === "WithStatement") {
          for (let k = c.firstChild; k; k = k.nextSibling) if (k.name === "as" && k.nextSibling?.name === "VariableName") add(k.nextSibling, k.to, () => null);
        } else if (c.name === "ImportStatement") this.imported(c, add);
        walk(c);
      }
    };
    walk(scope);
    return out;
  }

  private imported(n: SyntaxNode, add: (n: SyntaxNode, from: number, type: () => Type | null, kind?: Binding["kind"]) => void) {
    const whole = n.firstChild?.name === "import";
    let seen = false;
    for (const c of kids(n)) {
      if (c.name === "import") seen = true;
      else if (seen && c.name === "VariableName" && c.nextSibling?.name !== "as") {
        const original = c.prevSibling?.name === "as" ? c.prevSibling.prevSibling! : c;
        add(c, n.to, () => (whole ? { ...of(this.text(original)), module: true } : null), whole ? "module" : "variable");
      }
    }
  }

  private params(fn: SyntaxNode, add: (n: SyntaxNode, from: number, type: () => Type | null) => void) {
    const list = fn.getChild("ParamList");
    if (!list) return;
    let index = -1;
    for (let c = list.firstChild; c; c = c.nextSibling) {
      if (c.name !== "VariableName" || c.prevSibling?.name === "AssignOp") continue;
      const [id, place, star] = [c, ++index, c.prevSibling?.name];
      add(id, id.from, () => {
        if (star === "*") return of("tuple", null);
        if (star === "**") return of("dict", STR, null);
        return this.param(fn, id, place);
      });
    }
  }

  private param(fn: SyntaxNode, id: SyntaxNode, place: number): Type | null {
    const owner = this.owner(fn);
    if (owner && place === 0) return this.instance(owner);
    const hint = id.nextSibling?.name === "TypeDef" ? id.nextSibling : null;
    if (hint) return readType(this.text(hint).replace(/^:\s*/, ""));

    const name = this.text(id);
    const noted = new RegExp(`:type\\s+${name}\\s*:\\s*(.+)`).exec(this.text(fn));
    if (noted) return readType(noted[1]);

    const called = this.text(fn.getChild("VariableName") ?? id);
    const { signature } = this;
    if (signature && (called === signature.name || (signature.isClass && called === "__init__"))) {
      const p = signature.params.find((x) => x.name === name) ?? signature.params[owner ? place - 1 : place];
      if (p) return readType(p.type);
    }
    const start = id.nextSibling?.name === "AssignOp" ? id.nextSibling.nextSibling : null;
    return (start && this.infer(start)) ?? this.passed(fn, called, owner ? place - 1 : place);
  }

  /** What is passed in where the function is called. */
  private passed(fn: SyntaxNode, name: string, place: number): Type | null {
    if (fn.name !== "FunctionDefinition") return null;
    return this.once(`call ${fn.from} ${place}`, () => {
      let type: Type | null = null;
      this.tree.iterate({
        enter: (ref) => {
          if (type || ref.name !== "CallExpression") return !type;
          const [callee, args] = kids(ref.node);
          if (args && this.text(callee).replace(/^self\./, "") === name) {
            const given = values(kids(args))[place];
            if (given) type = this.infer(given);
          }
        },
      });
      return type;
    });
  }

  private assigned(n: SyntaxNode, add: (n: SyntaxNode, from: number, type: () => Type | null) => void) {
    const parts: SyntaxNode[][] = [[]];
    let hint: SyntaxNode | null = null;
    for (const c of kids(n)) {
      if (c.name === "AssignOp") parts.push([]);
      else if (c.name === "TypeDef") hint = c;
      else parts.at(-1)!.push(c);
    }
    const value = parts.length > 1 ? values(parts.pop()!) : [];
    const type = () => {
      if (hint) return readType(this.text(hint).replace(/^:\s*/, ""));
      return value.length > 1 ? of("tuple", ...value.map((v) => this.infer(v))) : value[0] ? this.infer(value[0]) : null;
    };
    for (const targets of parts) this.unpack(values(targets), n.to, type, add);
  }

  /** `for a, b in items`, as a statement or inside brackets. */
  private loops(n: SyntaxNode, add: (n: SyntaxNode, from: number, type: () => Type | null) => void) {
    let targets: SyntaxNode[] | null = null;
    for (const c of kids(n)) {
      if (c.name === "for") targets = [];
      else if (c.name === "in" && targets) {
        const [from, over] = [targets, c.nextSibling];
        targets = null;
        if (over) this.unpack(values(from), c.from, () => item(this.infer(over)), add);
      } else targets?.push(c);
    }
  }

  private unpack(targets: SyntaxNode[], from: number, type: () => Type | null, add: (n: SyntaxNode, from: number, type: () => Type | null) => void) {
    if (targets.length === 1) {
      const [t] = targets;
      if (t.name === "VariableName") add(t, from, type);
      else if (/^(Tuple|Array|Parenthesized)Expression$/.test(t.name)) this.unpack(values(kids(t)), from, type, add);
      return;
    }
    targets.forEach((t, i) => {
      const starred = t.prevSibling?.name === "*";
      this.unpack([t], from, () => {
        const whole = type();
        const part = whole?.name === "tuple" ? (whole.args[i] ?? null) : item(whole);
        return starred ? of("list", part) : part;
      }, add);
    });
  }

  /** The class a method is written in. */
  private owner(fn: SyntaxNode): SyntaxNode | null {
    let up = fn.parent;
    if (up?.name === "DecoratedStatement") up = up.parent;
    return up?.name === "Body" && up.parent?.name === "ClassDefinition" ? up.parent : null;
  }

  private instance(made: SyntaxNode): Type {
    const id = made.getChild("VariableName");
    return { ...of(id ? this.text(id) : ""), made };
  }

  /** What the code gives a class: its methods, and whatever is set on self. */
  attributes(made: SyntaxNode): Binding[] {
    const out = new Map<string, Binding>();
    const ends: Record<string, (() => Type | null)[]> = {};
    made.cursor().iterate((ref) => {
      const n = ref.node;
      if (n.name === "FunctionDefinition" && this.owner(n)?.from === made.from) {
        const id = n.getChild("VariableName");
        if (id) out.set(this.text(id), { name: this.text(id), kind: "function", from: id.from, type: () => null });
      }
      if (n.name !== "AssignStatement") return;
      const add = (at: SyntaxNode, _from: number, type: () => Type | null) => {
        const name = this.text(at);
        (ends[name] ??= []).push(type);
        out.set(name, { name, kind: "variable", from: at.from, type: () => this.fill(ends[name].map((t) => this.once(`self ${made.from} ${name} ${ends[name].indexOf(t)}`, t)).find(Boolean) ?? null, `self.${name}`, made) });
      };
      const [target, sign, value] = kids(n);
      const hint = sign?.name === "TypeDef" ? sign : null;
      const given = hint ? kids(n)[3] : value;
      if (target?.name === "MemberExpression" && target.firstChild && this.text(target.firstChild) === "self" && target.lastChild?.name === "PropertyName") {
        add(target.lastChild, n.to, () => (hint ? readType(this.text(hint).replace(/^:\s*/, "")) : given ? this.infer(given) : null));
      }
    });
    return [...out.values()];
  }

  /** An empty `[]` or `{}` says nothing about what goes in it, so this looks at what the code puts there. */
  private fill(type: Type | null, name: string, scope: SyntaxNode): Type | null {
    if (!type || type.args.some(Boolean) || !(PAIRS.has(type.name) || ITEMS.has(type.name))) return type;
    const args = this.once(`fill ${name} ${scope.from}`, () => {
      let [key, value]: (Type | null)[] = [null, null];
      scope.cursor().iterate((ref) => {
        if (ref.name === "AssignStatement" || ref.name === "UpdateStatement") {
          const [target, , given] = kids(ref.node);
          if (target?.name !== "MemberExpression" || target.lastChild?.name !== "Subscript" || this.text(target.firstChild!) !== name || !given) return;
          const [index] = values(kids(target.lastChild));
          if (PAIRS.has(type.name)) key ??= index ? this.infer(index) : null;
          if (PAIRS.has(type.name)) value ??= this.infer(given);
          else key ??= this.infer(given);
        } else if (ref.name === "CallExpression") {
          const [callee, given] = kids(ref.node);
          if (callee.name === "MemberExpression" && /^(append|appendleft|add)$/.test(this.text(callee.lastChild!)) && this.text(callee.firstChild!) === name && given) {
            const [first] = values(kids(given));
            if (first) key ??= this.infer(first);
          } else if (this.text(callee) === "heapq.heappush" && given) {
            const [heap, first] = values(kids(given));
            if (first && this.text(heap) === name) key ??= this.infer(first);
          }
        }
      });
      return PAIRS.has(type.name) ? [key, value] : [key];
    });
    return args?.some(Boolean) ? { ...type, args } : type;
  }

  /** What a name holds where it is used: the last thing put in it before that, if that can be told. */
  private lookup(n: SyntaxNode): { set: true; type: Type | null } | { set: false } {
    const name = this.text(n);
    for (const scope of this.scopes(n)) {
      const all = this.bindings(scope).filter((b) => b.name === name);
      if (!all.length) continue;
      const before = all.filter((b) => b.from <= n.from).reverse();
      for (const b of [...before, ...all.filter((b) => b.from > n.from)]) {
        const type = this.once(`${name} ${b.from} ${scope.from}`, b.type);
        if (type) return { set: true, type: this.fill(type, name, scope) };
      }
      return { set: true, type: null };
    }
    return { set: false };
  }

  /** A binding's type, filled in from how it is used. */
  typeOf(b: Binding, at: SyntaxNode): Type | null {
    if (b.kind !== "variable") return null;
    for (const scope of this.scopes(at)) {
      const all = this.bindings(scope).filter((x) => x.name === b.name);
      if (!all.length) continue;
      for (const x of all.reverse()) {
        const type = this.once(`${b.name} ${x.from} ${scope.from}`, x.type);
        if (type) return this.fill(type, b.name, scope);
      }
      return null;
    }
    return null;
  }

  infer(n: SyntaxNode): Type | null {
    switch (n.name) {
      case "String": case "FormatString": case "ContinuedString":
        return STR;
      case "Number":
        return /^0x|^[\d_]+$/i.test(this.text(n)) ? INT : of("float");
      case "Boolean":
        return BOOL;
      case "ParenthesizedExpression": {
        const [inner] = values(kids(n));
        return inner ? this.infer(inner) : of("tuple");
      }
      case "NamedExpression":
        return n.lastChild && this.infer(n.lastChild);
      case "ArrayExpression": case "SetExpression":
        return of(n.name === "ArrayExpression" ? "list" : "set", this.first(values(kids(n))));
      case "TupleExpression":
        return of("tuple", ...values(kids(n)).map((v) => this.infer(v)));
      case "DictionaryExpression": case "DictionaryComprehensionExpression": {
        const [key, colon, value] = values(kids(n));
        return colon?.name === ":" && value ? of("dict", this.infer(key), this.infer(value)) : of("dict");
      }
      case "ArrayComprehensionExpression": case "SetComprehensionExpression": case "ComprehensionExpression": {
        const [each] = values(kids(n));
        return of(n.name[0] === "A" ? "list" : n.name[0] === "S" ? "set" : "iter", each ? this.infer(each) : null);
      }
      case "ConditionalExpression":
        return (n.firstChild && this.infer(n.firstChild)) ?? (n.lastChild && this.infer(n.lastChild));
      case "UnaryExpression":
        return n.firstChild?.name === "not" ? BOOL : n.lastChild && this.infer(n.lastChild);
      case "BinaryExpression":
        return this.binary(n);
      case "VariableName": {
        const found = this.lookup(n);
        if (found.set) return found.type;
        const name = this.text(n);
        return Object.hasOwn(MODULES, name) ? { ...of(name), module: true } : null;
      }
      case "MemberExpression":
        return this.member(n);
      case "CallExpression":
        return this.call(n);
      default:
        return null;
    }
  }

  private first(nodes: SyntaxNode[]): Type | null {
    for (const n of nodes.slice(0, 4)) {
      const type = this.infer(n);
      if (type) return type;
    }
    return null;
  }

  private binary(n: SyntaxNode): Type | null {
    const [left, sign, right] = kids(n);
    if (!sign || !right) return null;
    if (sign.name === "and" || sign.name === "or") return this.infer(left) ?? this.infer(right);
    if (!/^(ArithOp|BitOp)$/.test(sign.name)) return BOOL;
    const [a, b] = [this.infer(left), this.infer(right)];
    if (a?.name === "str" && this.text(sign) === "%") return STR;
    if (this.text(sign) === "/") return of("float");
    const whole = [a, b].find((t) => t && !/^(int|float|bool)$/.test(t.name));
    if (whole) return whole;
    return a?.name === "float" || b?.name === "float" ? of("float") : (a ?? b);
  }

  private member(n: SyntaxNode): Type | null {
    const [object, last] = [n.firstChild!, n.lastChild!];
    const type = this.infer(object);
    if (!type) return null;
    if (last.name === "Subscript") {
      const inside = kids(last);
      if (inside.some((c) => c.name === ":")) return type;
      if (PAIRS.has(type.name)) return type.args[1] ?? null;
      const index = values(inside)[0];
      if (type.name === "tuple" && index?.name === "Number") return type.args[Number(this.text(index))] ?? null;
      return item(type);
    }
    const name = this.text(last);
    if (type.made) return this.attributes(type.made).find((a) => a.name === name && a.kind === "variable")?.type() ?? null;
    if (!type.module && !/^(ListNode|TreeNode)$/.test(type.name)) return null;
    const found = this.members(type).find((m) => m.name === name);
    return found?.gives ? readType(found.gives) : null;
  }

  members(type: Type): Member[] {
    const table = type.module ? MODULES : MEMBERS;
    return Object.hasOwn(table, type.name) ? table[type.name] : [];
  }

  private call(n: SyntaxNode): Type | null {
    const [callee, list] = kids(n);
    if (!callee || !list) return null;
    const args = values(kids(list));
    const passed = (i: number) => (args[i] ? this.infer(args[i]) : null);

    if (callee.name === "MemberExpression" && callee.lastChild?.name === "PropertyName") {
      const type = this.infer(callee.firstChild!);
      const name = this.text(callee.lastChild);
      if (!type) return null;
      if (type.made) {
        const method = kids(type.made.getChild("Body") ?? type.made)
          .map((c) => (c.name === "DecoratedStatement" ? c.getChild("FunctionDefinition") : c))
          .find((c) => c?.name === "FunctionDefinition" && this.text(c.getChild("VariableName") ?? c) === name);
        return method ? this.returned(method) : null;
      }
      const found = this.members(type).find((m) => m.name === name);
      if (type.module && NEW.has(name)) return this.make(name, args);
      if (!found?.gives) return null;
      return found.gives === "=" ? type : readType(found.gives, type.module ? [item(passed(0))] : type.args);
    }
    if (callee.name !== "VariableName") return null;

    const name = this.text(callee);
    for (const scope of this.scopes(callee)) {
      const mine = this.bindings(scope).findLast((b) => b.name === name && (b.kind === "function" || b.kind === "class"));
      if (!mine) continue;
      const def = this.tree.resolveInner(mine.from, 1).parent;
      return def?.name === "ClassDefinition" ? this.instance(def) : def ? this.returned(def) : null;
    }
    if (NEW.has(name)) return this.make(name, args);
    if (name === "zip") return of("iter", of("tuple", ...args.map((_, i) => item(passed(i)))));
    if ((name === "max" || name === "min") && args.length > 1 && args[1].name !== "VariableName") return passed(0) ?? passed(1);
    if ((name === "max" || name === "min") && args.length > 1 && !this.text(list).includes("=")) return passed(0) ?? passed(1);
    if (name === "map" && args[0]) return of("iter", MEMBERS[this.text(args[0])] ? of(this.text(args[0])) : null);
    if (/^(str|int|float|bool|ListNode|TreeNode)$/.test(name)) return of(name);
    const found = this.given.get(name);
    return found?.gives ? readType(found.gives, [item(passed(0))]) : null;
  }

  /** `list(x)`, `defaultdict(list)`, `Counter(s)` and so on. */
  private make(name: string, args: SyntaxNode[]): Type {
    const from = args[0] ? this.infer(args[0]) : null;
    if (name === "Counter") return of("Counter", item(from), INT);
    if (name === "defaultdict") {
      const start = args[0] ? this.text(args[0]) : "";
      const value = args[0]?.name === "LambdaExpression" ? this.infer(args[0].lastChild!) : Object.hasOwn(MEMBERS, start) ? of(start) : null;
      return value ? of(name, null, value) : of(name);
    }
    if (PAIRS.has(name)) return from && PAIRS.has(from.name) ? of(name, ...from.args) : from ? of(name, ...(item(from)?.args ?? [])) : of(name);
    return from ? of(name, item(from)) : of(name);
  }

  private returned(fn: SyntaxNode): Type | null {
    const hint = fn.getChild("TypeDef");
    if (hint) return readType(this.text(hint).replace(/^->\s*/, ""));
    return this.once(`return ${fn.from}`, () => {
      let type: Type | null = null;
      fn.cursor().iterate((ref) => {
        if (type || (ref.name === "FunctionDefinition" && ref.from !== fn.from)) return false;
        if (ref.name !== "ReturnStatement") return;
        const given = values(kids(ref.node)).slice(1);
        type = given.length > 1 ? of("tuple", ...given.map((v) => this.infer(v))) : given[0] ? this.infer(given[0]) : null;
      });
      return type;
    });
  }
}
