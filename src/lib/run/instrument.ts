import { parse, type Node } from "acorn";

type Any = Node & Record<string, unknown>;
interface Name {
  name: string;
  /** Where its declaration ends. Before that it can't be read. */
  from: number;
}
/** The names each block can see, innermost last. */
type Scope = Name[][];

const isNode = (v: unknown): v is Any => typeof v === "object" && v !== null && typeof (v as Any).type === "string";
const children = (n: Any) => Object.values(n).flat().filter(isNode).sort((a, b) => a.start - b.start);
const isFunction = (n: Any) => /Function/.test(n.type);

/** The names a declaration or a parameter makes, `{ a, b: [c] }` included. */
function named(pattern: unknown): string[] {
  if (!isNode(pattern)) return [];
  if (pattern.type === "Identifier") return [pattern.name as string];
  if (pattern.type === "MemberExpression") return [];
  if (pattern.type === "Property") return named(pattern.value);
  if (pattern.type === "AssignmentPattern") return named(pattern.left);
  return children(pattern).flatMap(named);
}
const declared = (n: Any): Name[] => (n.declarations as Any[]).flatMap((d) => named(d.id).map((name) => ({ name, from: n.end })));

/** Every name a function's own code makes, except inside blocks and functions of their own. */
const inBlock = (body: Any[]) => body.flatMap((s) => (s.type === "VariableDeclaration" ? declared(s) : []));

/**
 * Puts a call after every line that does something, so running the code tells us what each line did.
 * The lines keep their numbers. Throws a SyntaxError when the code can't be read.
 *
 * `__t(line, vars)` says a line ran, `__c` passes on what a condition came to, and `__r` what is returned.
 */
export function instrument(code: string, withThis: boolean): string {
  const tree = parse(code, { ecmaVersion: "latest", locations: true, allowReturnOutsideFunction: true }) as unknown as Any;
  const edits: { at: number; text: string }[] = [];
  const put = (at: number, text: string) => void edits.push({ at, text });
  const line = (n: Any) => n.loc!.start.line;
  const vars = (scope: Scope, at: number) => {
    const names = [...new Set(scope.flat().filter((n) => n.from <= at).map((n) => n.name))].filter((n) => n !== "arguments");
    return `()=>[{${names.join()}},${withThis ? "this" : "null"}]`;
  };

  const list = (body: Any[], scope: Scope) => {
    const inner = [...scope, inBlock(body)];
    body.forEach((s) => statement(s, inner));
  };
  /** One statement where a block could be: gets braces, so that calls can go beside it. */
  const branch = (s: Any, scope: Scope, first = "") => {
    if (s.type === "BlockStatement") {
      put(s.start + 1, first);
      return list(s.body as Any[], scope);
    }
    put(s.start, `{${first}`);
    statement(s, scope);
    put(s.end, "}");
  };
  const wrap = (e: Any, call: string, scope: Scope, at: number) => {
    put(e.start, `${call}(${line(e)},(`);
    walk(e, scope);
    put(e.end, `),${vars(scope, at)})`);
  };

  function statement(s: Any, scope: Scope): void {
    switch (s.type) {
      case "BlockStatement":
        return list(s.body as Any[], scope);
      case "ExpressionStatement":
      case "VariableDeclaration":
        walk(s, scope);
        return put(s.end, `;__t(${line(s)},${vars(scope, s.end)});`);
      case "IfStatement":
        wrap(s.test as Any, "__c", scope, s.start);
        branch(s.consequent as Any, scope);
        if (isNode(s.alternate)) {
          put(s.alternate.start, " ");
          branch(s.alternate, scope);
        }
        return;
      case "WhileStatement":
        wrap(s.test as Any, "__c", scope, s.start);
        return branch(s.body as Any, scope);
      case "DoWhileStatement":
        branch(s.body as Any, scope);
        return wrap(s.test as Any, "__c", scope, s.start);
      case "ForStatement": {
        const init = s.init as Any | null;
        const inner = [...scope, init?.type === "VariableDeclaration" ? declared(init) : []];
        const from = init?.end ?? s.start;
        if (init) walk(init, inner);
        if (isNode(s.test)) wrap(s.test, "__c", inner, from);
        if (isNode(s.update)) walk(s.update, inner);
        return branch(s.body as Any, inner, s.test ? "" : `__t(${line(s)},${vars(inner, from)});`);
      }
      case "ForOfStatement":
      case "ForInStatement": {
        const left = s.left as Any;
        const inner = [...scope, left.type === "VariableDeclaration" ? declared(left) : []];
        walk(s.right as Any, scope);
        return branch(s.body as Any, inner, `__t(${line(s)},${vars(inner, left.end)});`);
      }
      case "ReturnStatement":
        if (isNode(s.argument)) {
          // The bracket has to be on the same line as `return`, or JavaScript ends the statement there.
          return wrap(s.argument, "__r", scope, s.start);
        }
      // falls through
      case "BreakStatement":
      case "ContinueStatement":
      case "ThrowStatement":
        put(s.start, `{__t(${line(s)},${vars(scope, s.start)});`);
        walk(s, scope);
        return put(s.end, "}");
      case "SwitchStatement": {
        walk(s.discriminant as Any, scope);
        const cases = s.cases as Any[];
        const inner = [...scope, inBlock(cases.flatMap((c) => c.consequent as Any[]))];
        return cases.forEach((c) => (c.consequent as Any[]).forEach((x) => statement(x, inner)));
      }
      case "TryStatement": {
        statement(s.block as Any, scope);
        const h = s.handler as Any | null;
        if (h) statement(h.body as Any, [...scope, named(h.param).map((name) => ({ name, from: 0 }))]);
        if (isNode(s.finalizer)) statement(s.finalizer, scope);
        return;
      }
      case "LabeledStatement":
        return statement(s.body as Any, scope);
      default:
        return walk(s, scope);
    }
  }

  /** Expressions are left as they are. Only the functions in them have lines of their own. */
  function walk(n: Any, scope: Scope, called = false): void {
    if (isFunction(n)) {
      const inner = [...scope, (n.params as Any[]).flatMap(named).map((name) => ({ name, from: 0 }))];
      const body = n.body as Any;
      if (body.type === "BlockStatement") return list(body.body as Any[], inner);
      if (called) return wrap(body, "__r", inner, n.start);
      put(body.start, `__n(${line(body)},(`);
      walk(body, inner);
      return put(body.end, "))");
    }
    const keeps = n.type === "VariableDeclarator" || n.type === "AssignmentExpression";
    children(n).forEach((c) => walk(c, scope, keeps));
  }

  list(tree.body as Any[], []);
  let out = "";
  let at = 0;
  for (const e of [...edits].sort((a, b) => a.at - b.at)) {
    out += code.slice(at, e.at) + e.text;
    at = e.at;
  }
  return out + code.slice(at);
}
