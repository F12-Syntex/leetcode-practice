/** What code means to someone reading it: its lines without comments, blank lines and spacing. No AI needed. */
export interface CodeLine {
  /** Its line number. */
  n: number;
  words: string[];
  /** How deep it is, where that has a meaning of its own. Zero elsewhere. */
  depth: number;
}

const HASH = /^(python|ruby|elixir|bash)/;
const isPython = (lang: string) => lang.startsWith("python");

const comment = (lang: string) => (HASH.test(lang) ? "#[^\\n]*" : lang === "racket" ? ";[^\\n]*" : lang === "erlang" ? "%[^\\n]*" : "//[^\\n]*|/\\*[\\s\\S]*?(?:\\*/|$)");
const quoted = (lang: string) => (isPython(lang) ? `"""[\\s\\S]*?(?:"""|$)|'''[\\s\\S]*?(?:'''|$)|` : "") + `"(?:\\\\.|[^"\\\\\\n])*"?|'(?:\\\\.|[^'\\\\\\n])*'?` + (lang === "javascript" || lang === "typescript" ? "|`(?:\\\\.|[^`\\\\])*`?" : "");
const WORD = /^[\p{L}_$][\p{L}\p{N}_$]*$/u;
/** Two names side by side need a space, but `a=1` and `a = 1` are the same. */
const split = (lang: string) => new RegExp(`(?<skip>${comment(lang)})|(?<word>${quoted(lang)}|[\\p{L}_$][\\p{L}\\p{N}_$]*|[\\d.]*\\d[\\w.]*|[=!<>]==?|[-+*/%&|^]=|\\*\\*|//|&&|\\|\\||\\+\\+|--|->|=>|<<|>>|\\S)`, "gu");

/** Printing something to look at it doesn't change what the code does. */
const isPrint = (words: string[]) => (words[0] === "print" || (words[0] === "console" && words[2] === "log")) && opens(words) === 0;
const opens = (words: string[]) => words.reduce((n, w) => n + (/^[([{]$/.test(w) ? 1 : /^[)\]}]$/.test(w) ? -1 : 0), 0);

export function codeLines(text: string, lang: string): CodeLine[] {
  const starts = [0];
  for (let i = text.indexOf("\n"); i >= 0; i = text.indexOf("\n", i + 1)) starts.push(i + 1);
  const rows = new Map<number, string[]>();
  let line = 0;
  for (const m of text.matchAll(split(lang))) {
    if (m.groups!.word === undefined) continue;
    while (line + 1 < starts.length && starts[line + 1] <= m.index) line++;
    const row = rows.get(line);
    if (row) row.push(m[0]);
    else rows.set(line, [m[0]]);
  }
  const out: CodeLine[] = [];
  const indents = [0];
  let inside = 0;
  for (const [i, words] of rows) {
    if (isPython(lang) && inside === 0) {
      const indent = /^[ \t]*/.exec(text.slice(starts[i]))![0].replace(/\t/g, "    ").length;
      while (indents.length > 1 && indent < indents.at(-1)!) indents.pop();
      if (indent > indents.at(-1)!) indents.push(indent);
    }
    const depth = isPython(lang) ? indents.length - 1 : 0;
    if (inside > 0 || !isPrint(words)) out.push({ n: i + 1, words, depth });
    inside = Math.max(0, inside + opens(words));
  }
  return out;
}

export const keyOf = ({ words, depth }: CodeLine) => `${depth} ${words.join(" ")}`;

/** The names the code itself makes, so that changing `len` to `max` isn't taken for a new name. */
function madeHere(lines: CodeLine[], lang: string): Set<string> {
  const made = new Set<string>();
  for (const { words } of lines) {
    let depth = 0;
    let looping = false;
    const first = words.findIndex((w) => w === "=");
    words.forEach((w, i) => {
      if (/^[([{]$/.test(w)) depth++;
      if (/^[)\]}]$/.test(w)) depth--;
      if (isPython(lang) && w === "for") looping = true;
      if (w === "in") looping = false;
      if (!WORD.test(w) || words[i - 1] === ".") return;
      const set = words[i + 1] === "=" && (depth === 0 || WORD.test(words[i - 1] ?? ""));
      const several = isPython(lang) && depth === 0 && i < first;
      const given = isPython(lang) && words[0] === "def" && i > 1;
      if (set || several || given || (looping && w !== "for") || /^(let|const|var)$/.test(words[i - 1] ?? "")) made.add(w);
    });
  }
  return made;
}

export const namesMade = (text: string, lang: string) => madeHere(codeLines(text, lang), lang);

/** The names that changed, from old to new, when two pieces of code mean the same. Null when they don't. */
export function renamed(a: CodeLine[], b: CodeLine[], lang: string): Map<string, string> | null {
  if (a.length !== b.length) return null;
  const to = new Map<string, string>();
  const from = new Map<string, string>();
  for (let i = 0; i < a.length; i++) {
    if (a[i].depth !== b[i].depth || a[i].words.length !== b[i].words.length) return null;
    for (let k = 0; k < a[i].words.length; k++) {
      const [x, y] = [a[i].words[k], b[i].words[k]];
      if (!WORD.test(x) || !WORD.test(y) || a[i].words[k - 1] === ".") {
        if (x !== y) return null;
        continue;
      }
      // One name for one name, everywhere.
      if ((to.get(x) ?? y) !== y || (from.get(y) ?? x) !== x) return null;
      to.set(x, y);
      from.set(y, x);
    }
  }
  const names = new Map([...to].filter(([x, y]) => x !== y));
  if (!names.size) return names;
  const [before, after] = [madeHere(a, lang), madeHere(b, lang)];
  return [...names].every(([x, y]) => before.has(x) && after.has(y)) ? names : null;
}

export const sameMeaning = (a: string, b: string, lang: string) => a === b || renamed(codeLines(a, lang), codeLines(b, lang), lang) !== null;
