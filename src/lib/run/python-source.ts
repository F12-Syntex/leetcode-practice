/**
 * Runs in Python itself, inside the browser. `solve(job)` takes and gives JSON, and does for Python what execute.ts and
 * trace.ts do for JavaScript: it checks the examples, and can write down what every line did.
 */
export const HARNESS = String.raw`
import ast, builtins, io, json, math, re, sys, traceback, types
from collections import deque

FILE = "Solution.py"
MOST_STEPS, MOST_MOMENTS, MOST_VALUES, LONGEST, DEEPEST = 400_000, 1_500, 250_000, 64, 5
MOST_NODES, MOST_PRINTED = 100_000, 2_000

class ListNode:
    def __init__(self, val=0, next=None):
        self.val, self.next = val, next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val, self.left, self.right = val, left, right

class Stopped(BaseException):
    pass

# What LeetCode has ready without an import.
READY = """
import array, bisect, collections, copy, functools, heapq, itertools, math, operator, random, re, string
from bisect import *
from collections import *
from functools import *
from heapq import *
from itertools import *
from math import *
from typing import *
pow = __builtins__["pow"] if isinstance(__builtins__, dict) else __builtins__.pow
"""

# ---- Inputs and answers

def to_list(values):
    head = None
    for v in reversed(values):
        head = ListNode(v, head)
    return head

def to_tree(values):
    if not values or values[0] is None:
        return None
    nodes = [None if v is None else TreeNode(v) for v in values]
    rest = iter(nodes[1:])
    for n in nodes:
        if n:
            n.left, n.right = next(rest, None), next(rest, None)
    return nodes[0]

def from_list(n):
    out = []
    while n:
        if len(out) >= MOST_NODES:
            raise ValueError("The list you returned has a loop in it")
        out.append(n.val)
        n = n.next
    return out

def from_tree(root):
    out, queue = [], [root]
    for n in queue:
        if len(queue) > MOST_NODES:
            raise ValueError("The tree you returned has a loop in it")
        out.append(n.val if n else None)
        if n:
            queue += [n.left, n.right]
    while out and out[-1] is None:
        out.pop()
    return out

def item_type(t):
    m = re.fullmatch(r"list<(.+)>", t)
    return m[1] if m else t[:-2] if t.endswith("[]") else None

def read(v, t):
    if t == "ListNode":
        return to_list(v)
    if t == "TreeNode":
        return to_tree(v)
    if t == "double" and isinstance(v, int):
        return float(v)
    item = item_type(t)
    return [read(x, item) for x in v] if item and isinstance(v, list) else v

def write(v, t):
    if t == "ListNode":
        return from_list(v)
    if t == "TreeNode":
        return from_tree(v)
    item = item_type(t)
    if item and isinstance(v, (list, tuple, deque, set)):
        return [write(x, item) for x in v]
    if t == "double" and isinstance(v, int) and not isinstance(v, bool):
        return float(v)
    return v

def as_json(v):
    try:
        return json.dumps(v, separators=(",", ":"), ensure_ascii=False, default=lambda x: list(x) if isinstance(x, (set, deque, types.GeneratorType)) else str(x))
    except (TypeError, ValueError):
        return str(v)

# ---- Python 2, which is what LeetCode means by "Python"

def div(a, b):
    return a // b if isinstance(a, int) and isinstance(b, int) else a / b

def listed(v):
    return list(v) if isinstance(v, (type({}.keys()), type({}.values()), type({}.items()))) else v

def old_names():
    listing = lambda f: lambda *a: list(f(*a))
    import functools
    return dict(xrange=range, range=listing(range), map=listing(map), filter=listing(filter), zip=listing(zip), reduce=functools.reduce,
                unicode=str, basestring=str, long=int, unichr=chr, raw_input=input)

class Old(ast.NodeTransformer):
    def visit_BinOp(self, n):
        self.generic_visit(n)
        return ast.copy_location(ast.Call(ast.Name("__div__", ast.Load()), [n.left, n.right], []), n) if isinstance(n.op, ast.Div) else n

    def visit_AugAssign(self, n):
        self.generic_visit(n)
        if not isinstance(n.op, ast.Div) or not isinstance(n.target, ast.Name):
            return n
        return ast.copy_location(ast.Assign([n.target], ast.Call(ast.Name("__div__", ast.Load()), [ast.Name(n.target.id, ast.Load()), n.value], [])), n)

    def visit_Call(self, n):
        self.generic_visit(n)
        if not isinstance(n.func, ast.Attribute):
            return n
        name = n.func.attr
        if name == "has_key" and len(n.args) == 1:
            return ast.copy_location(ast.Compare(n.args[0], [ast.In()], [n.func.value]), n)
        if n.args or n.keywords:
            return n
        if name in ("iteritems", "iterkeys", "itervalues"):
            n.func.attr = name[4:]
        elif name in ("items", "keys", "values"):
            return ast.copy_location(ast.Call(ast.Name("__listed__", ast.Load()), [n], []), n)
        return n

def parse(code, old):
    try:
        return ast.parse(code, FILE)
    except SyntaxError:
        if not old:
            raise
        try:
            return ast.parse(re.sub(r"(?m)^(\s*)print[ \t]+(?!\()(.+)$", r"\1print(\2)", code), FILE)
        except SyntaxError:
            pass
        raise

# ---- Watching it run

class Tests(ast.NodeTransformer):
    """Notes what each condition came to."""
    def wrap(self, n):
        self.generic_visit(n)
        n.test = ast.copy_location(ast.Call(ast.Name("__test__", ast.Load()), [n.test], []), n.test)
        return n
    visit_If = visit_While = wrap

def layout(tree):
    """The line each statement starts on, the lines inside each for loop, and the lines that return."""
    starts, bodies, returns = {}, {}, set()
    for n in ast.walk(tree):
        if not isinstance(n, ast.stmt):
            continue
        body = getattr(n, "body", None)
        last = body[0].lineno - 1 if body else n.end_lineno
        for line in range(n.lineno, max(n.lineno, last) + 1):
            starts[line] = n.lineno
        if isinstance(n, (ast.For, ast.AsyncFor)):
            bodies[n.lineno] = (body[0].lineno, body[-1].end_lineno)
        if isinstance(n, ast.Return):
            returns.add(n.lineno)
    return starts, bodies, returns

class Copier:
    """Copies what variables hold, so that a later change doesn't change what was written down."""
    def __init__(self):
        self.used, self.ids = 0, {}

    def id(self, node):
        # The node is kept, or a new one could get its number.
        return self.ids.setdefault(id(node), (len(self.ids) + 1, node))[0]

    def nodes(self, v):
        out = {"$nodes": "list" if isinstance(v, ListNode) else "tree", "items": [], "ids": []}
        items, ids = out["items"], out["ids"]
        if isinstance(v, ListNode):
            while isinstance(v, ListNode) and len(items) < LONGEST:
                if self.id(v) in ids:
                    out["loop"] = ids.index(self.id(v))
                    break
                items.append(self.copy(v.val, 1))
                ids.append(self.id(v))
                v = v.next
            return out
        queue = [v]
        for n in queue:
            if len(items) >= LONGEST:
                break
            items.append(self.copy(n.val, 1) if n else None)
            ids.append(self.id(n) if n else 0)
            if n:
                queue += [n.left, n.right]
        while ids and ids[-1] == 0:
            items.pop()
            ids.pop()
        return out

    def copy(self, v, depth=0):
        self.used += 1
        if v is None or isinstance(v, bool):
            return v
        if isinstance(v, str):
            return v if len(v) <= 300 else v[:299] + "…"
        if isinstance(v, int):
            return int(v) if abs(v) < 2**53 else {"$big": str(v)[:40]}
        if isinstance(v, float):
            return v if math.isfinite(v) else {"$float": "nan" if v != v else "inf" if v > 0 else "-inf"}
        if isinstance(v, (ListNode, TreeNode)):
            return self.nodes(v)
        if depth >= DEEPEST:
            return "…"
        some = lambda all: [x for x, _ in zip(all, range(LONGEST))]
        if isinstance(v, (list, tuple, deque, range)) or type(v).__name__ == "array":
            return [self.copy(x, depth + 1) for x in some(v)]
        if isinstance(v, (set, frozenset)):
            return {"$set": [self.copy(x, depth + 1) for x in some(v)]}
        if isinstance(v, dict):
            return {"$map": [[self.copy(k, depth + 1), self.copy(x, depth + 1)] for k, x in some(v.items())]}
        if hasattr(v, "__dict__") and not isinstance(v, type):
            return {"$object": [[k, self.copy(x, depth + 1)] for k, x in some(vars(v).items()) if not callable(x)]}
        return type(v).__name__

SKIP = (types.FunctionType, types.BuiltinFunctionType, types.MethodType, types.ModuleType, types.GeneratorType, type)

class Watcher:
    def __init__(self, tree, only_counts):
        self.starts, self.bodies, self.returns = layout(tree)
        self.only_counts = only_counts
        self.cases, self.now = [], None

    def case(self):
        self.steps, self.copier, self.open = 0, Copier(), {}
        self.now = {"moments": [], "counts": {}, "cut": self.only_counts}
        self.cases.append(self.now)

    def test(self, value):
        value = bool(value)
        entry = self.open.get(id(sys._getframe(1)))
        if entry:
            entry["test"] = value
        return value

    def write(self, frame, entry, gives=None):
        now = self.now
        if now["cut"]:
            return
        if len(now["moments"]) >= MOST_MOMENTS or self.copier.used > MOST_VALUES:
            now["cut"] = True
            return
        held = dict(frame.f_locals)
        me = held.pop("self", None)
        if hasattr(me, "__dict__"):
            held = {**vars(me), **held}
        moment = {"line": entry["line"], "vars": {k: self.copier.copy(v) for k, v in held.items() if k.isidentifier() and not isinstance(v, SKIP) and not k.startswith("__")}}
        if "test" in entry:
            moment["test"] = entry["test"]
        if gives is not None:
            moment["gives"] = {"value": self.copier.copy(gives[0])}
        now["moments"].append(moment)

    def trace(self, frame, event, arg):
        if frame.f_code.co_filename != FILE or frame.f_code.co_name.startswith("<"):
            return None
        return self.local

    def local(self, frame, event, arg):
        key = id(frame)
        entry = self.open.get(key)
        if event == "exception":
            if entry:
                entry["raised"] = True
            return self.local
        if event == "return":
            if entry and not (entry.get("raised") and arg is None):
                self.write(frame, entry, (arg,) if entry["line"] in self.returns else None)
            self.open.pop(key, None)
            return self.local
        if event != "line":
            return self.local
        line = self.starts.get(frame.f_lineno, frame.f_lineno)
        # The rest of a statement that is written over a few lines.
        if entry and entry["line"] == line and frame.f_lineno != entry["at"]:
            entry["at"] = frame.f_lineno
            entry["wide"] = True
            return self.local
        if entry and entry["line"] == line and entry.get("wide"):
            return self.local
        if entry:
            body = self.bodies.get(entry["line"])
            # A loop that looks for one more and finds none has done nothing.
            if not body or body[0] <= line <= body[1]:
                self.write(frame, entry)
        self.steps += 1
        if self.steps > MOST_STEPS:
            raise Stopped("It ran {:,} steps without finishing. Is there a loop that never ends?".format(MOST_STEPS))
        counts = self.now["counts"]
        counts[line] = counts.get(line, 0) + 1
        self.open[key] = {"line": line, "at": frame.f_lineno}
        return self.local

# ---- The whole job

def explain(e):
    if isinstance(e, Stopped):
        return str(e), None
    if isinstance(e, SyntaxError) and e.filename == FILE:
        return f"{type(e).__name__}: {e.msg}\nLine {e.lineno} (Solution.py)", e.lineno
    own = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == FILE]
    words = str(e).strip('"') if isinstance(e, KeyError) else str(e)
    where = "".join(f"\nLine {f.lineno} in {f.name} (Solution.py)" for f in reversed(own[-4:]))
    return (f"{type(e).__name__}: {words}" if words else type(e).__name__) + where, own[-1].lineno if own else None

def solve(raw):
    job = json.loads(raw)
    sign, old = job["signature"], job["old"]
    results, watcher = [], None
    said = io.StringIO()

    def failed(e):
        error, line = explain(e)
        return {"ok": False, "error": error, "line": line, "cases": results}

    def say(*args, **more):
        if said.tell() <= MOST_PRINTED:
            more.pop("file", None)
            builtins.print(*args, file=said, **more)

    def done(result):
        return json.dumps({"result": result, "cases": watcher.cases if watcher else []})

    space = {"__name__": "solution", "ListNode": ListNode, "TreeNode": TreeNode}
    limit = sys.getrecursionlimit()
    try:
        exec(READY, space)
        space.update(print=say, __div__=div, __listed__=listed)
        if old:
            space.update(old_names())
        tree = parse(job["code"], old)
        if old:
            tree = Old().visit(tree)
        if job["watch"]:
            watcher = Watcher(tree, job["watch"] == "counts")
            space["__test__"] = watcher.test
            tree = Tests().visit(tree)
        exec(compile(ast.fix_missing_locations(tree), FILE, "exec"), space)
        name = sign["name"] if sign["isClass"] else "Solution"
        made = space.get(name)
        if not isinstance(made, type):
            raise NameError(f"class {name} is missing. LeetCode calls it by that name")
        if not sign["isClass"] and not hasattr(made, sign["name"]):
            raise NameError(f"{sign['name']} is missing. LeetCode calls it by that name")
    except BaseException as e:
        return done(failed(e))

    def ask(values):
        if sign["isClass"]:
            methods, inputs = values
            target = made(*inputs[0])
            return [None] + [getattr(target, m)(*a) for m, a in zip(methods[1:], inputs[1:])]
        args = [read(v, p["type"]) for v, p in zip(values, sign["params"])]
        value = getattr(made(), sign["name"])(*args)
        return write(args[0], sign["params"][0]["type"]) if sign["returns"] == "void" else write(value, sign["returns"])

    for case in job["cases"]:
        said.seek(0)
        said.truncate()
        try:
            values = [json.loads(l) for l in case["input"].split("\n")]
            if watcher:
                watcher.case()
                sys.settrace(watcher.trace)
            try:
                got = ask(values)
            finally:
                sys.settrace(None)
        except BaseException as e:
            return done(failed(e))
        results.append({"got": as_json(got), "printed": said.getvalue().rstrip()})
    return done({"ok": True, "error": None, "line": None, "cases": results})
`;
