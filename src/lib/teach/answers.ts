import { sameCode } from "./lines";
import { readPicture, type PicturePlan } from "./picture";

/** Why an answer can't be used, in words the model can act on. */
export class Unusable extends Error {}

export interface Play {
  /** Bits of the problem text that open a picture. */
  phrases: { text: string; say: string; picture: PicturePlan }[];
  puzzle: { ask: string; picture: PicturePlan; answers: string[][]; why: string; nudge: string } | null;
}

export interface Part {
  name: string;
  ask: string;
  picture: PicturePlan;
  /** When to show the picture, as an expression. Empty for the first moment it can be drawn. */
  when: string;
  /** Exactly one has nothing wrong with it. */
  options: { text: string; wrong: string }[];
  why: string;
  write: string;
  hint: string;
  shape: string;
  /** The whole solution as it stands after this part. */
  code: string;
  watch: string[];
}
export interface Lesson {
  idea: string;
  time: string;
  space: string;
  parts: Part[];
  /** The finished solution in JavaScript, which the pictures come from. */
  run: string;
  /** What it runs on for the pictures. */
  input: string;
}

/** A step can go round others, as a loop does. `lines` are the ones that are only its own. */
export interface Step {
  id: string;
  from: number;
  to: number;
  lines: number[];
  name: string;
  does: string;
  /** Null until it is asked for. */
  picture: PicturePlan | null;
}

/** One mistake: the first one the code runs into. */
export interface Wrong {
  line: number;
  /** What went wrong, as a plain fact. */
  happened: string;
  /** One question that leads to it. */
  ask: string;
  /** An expression that is true when it goes wrong. */
  when: string;
  /** The explanation, for when the question doesn't help. */
  tell: string;
  /** There are other mistakes, for after this one. */
  more: boolean;
}

export interface Speed {
  time: string;
  space: string;
  why: string;
  fastest: boolean;
  says: string;
  others: { name: string; time: string; space: string; say: string }[];
  /** Makes an input of size n. JavaScript, only run in the worker. */
  grow: string;
}

export interface Verdict {
  done: number;
  say: string;
}

export type Raw = Record<string, unknown>;
const object = (v: unknown): Raw => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Raw) : {});
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.map(object) : []);
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** Code keeps its indents, and loses the fence some models put round it. */
const code = (v: unknown) => (typeof v === "string" ? v.replace(/^\s*```\w*\n|\n?```\s*$/g, "").trimEnd() : "");

/** Models wrap JSON in words or a code block now and then. */
function json(answer: string): Raw {
  try {
    return object(JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1)));
  } catch (error) {
    throw new Unusable(`It wasn't valid JSON (${error instanceof Error ? error.message : error}).`);
  }
}
const need = (ok: unknown, problem: string) => {
  if (!ok) throw new Unusable(problem);
};

const id = (at: unknown): string => (Array.isArray(at) ? at.join() : String(at).replace(/[\s()[\]]/g, ""));

export function readPlay(answer: string): Play {
  const raw = json(answer);
  const phrases = list(raw.phrases)
    .map((p) => ({ text: text(p.text), say: text(p.say), picture: readPicture(p.picture) }))
    // A whole sentence underlined says nothing about which word is meant.
    .filter((p) => p.text && p.say && p.text.split(/\s+/).length <= 4);
  const t = object(raw.try);
  const answers = (Array.isArray(t.answers) ? t.answers : []).map((a) => (Array.isArray(a) ? a : [a]).map(id)).filter((a) => a.length);
  const puzzle = { ask: text(t.ask), picture: readPicture(t.picture), answers, why: text(t.why), nudge: text(t.nudge) };
  const works = puzzle.ask && puzzle.picture.length && answers.length;
  need(phrases.length || works, "It had no phrases and no puzzle.");
  return { phrases, puzzle: works ? puzzle : null };
}

export function readLesson(answer: string): Lesson {
  const raw = json(answer);
  const parts = list(raw.parts).map((p, i): Part => {
    const options = list(p.options).map((o) => ({ text: text(o.text), wrong: text(o.wrong) })).filter((o) => o.text);
    const part = {
      name: text(p.name), ask: text(p.ask), picture: readPicture(p.picture), when: text(p.when).replace(/^=\s*/, ""), options,
      why: text(p.why), write: text(p.write), hint: text(p.hint), shape: code(p.shape), code: code(p.code),
      watch: Array.isArray(p.watch) ? p.watch.filter((w): w is string => typeof w === "string").map((w) => w.replace(/^this\./, "")) : [],
    };
    need(part.name && part.ask && part.write && part.code, `Part ${i + 1} is missing its name, ask, write or code.`);
    need(options.length > 1 && options.filter((o) => !o.wrong).length === 1, `Part ${i + 1} needs exactly one option with an empty "wrong".`);
    return part;
  });
  need(parts.length > 1, "It needs at least two parts.");
  return { idea: text(raw.idea), time: text(raw.time), space: text(raw.space), parts, run: code(raw.run), input: text(raw.input) };
}

/** Shares the lines out. One in several steps belongs to the smallest, which says the most about it. */
export function share(found: Step[], lines: number): Step[] {
  const all = [...found].sort((a, b) => a.from - b.from || b.to - a.to);
  const owner = Array.from({ length: lines + 1 }, (_, n) => all.filter((s) => n >= s.from && n <= s.to).reduce<Step | null>((a, s) => (a && a.to - a.from < s.to - s.from ? a : s), null));
  return all.map((s) => ({ ...s, lines: owner.flatMap((o, n) => (o === s ? [n] : [])) })).filter((s) => s.lines.length);
}

/** The steps in an answer, with the ones that were `kept` from before. An answer names those by number when it replaces them. */
export function readSteps(answer: string, lines: number, kept: Step[] = []): Step[] {
  const raw = list(json(answer).steps);
  const inside = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= lines;
  const at = Date.now().toString(36);
  const found = raw
    .filter((s) => inside(s.from) && inside(s.to) && s.from <= s.to && text(s.does))
    .map((s, i): Step => {
      const picture = readPicture(s.picture);
      return { id: `${at}-${i}`, from: s.from as number, to: s.to as number, lines: [], name: text(s.name) || `Line ${s.from}`, does: text(s.does), picture: picture.length ? picture : null };
    });
  need(found.length, `No step named lines from 1 to ${lines}.`);
  const replaced = new Set(raw.flatMap((s) => (Array.isArray(s.replaces) ? s.replaces : [])));
  return share([...found, ...kept.filter((_, i) => !replaced.has(i + 1))], lines);
}

export function readDrawing(answer: string): PicturePlan {
  const picture = readPicture(json(answer).picture);
  need(picture.length, `"picture" had no drawing that can be shown.`);
  return picture;
}

export function readWhy(answer: string, lines: number): Wrong {
  const wrong = readWrong(json(answer), lines);
  need(wrong, `The code failed, so say why, with "line" from 1 to ${lines} and "ask".`);
  return wrong!;
}

function readWrong(value: unknown, lines: number): Wrong | null {
  const w = object(value);
  if (!Number.isInteger(w.line) || (w.line as number) < 1 || (w.line as number) > lines || !text(w.ask)) return null;
  return { line: w.line as number, happened: text(w.happened), ask: text(w.ask), when: text(w.when).replace(/^=\s*/, ""), tell: text(w.tell), more: w.more === true };
}

export function readSpeed(answer: string): Speed {
  const raw = json(answer);
  const speed = {
    time: text(raw.time), space: text(raw.space), why: text(raw.why), fastest: raw.fastest === true, says: text(raw.says), grow: code(raw.grow),
    others: list(raw.others).map((o) => ({ name: text(o.name), time: text(o.time), space: text(o.space), say: text(o.say) })).filter((o) => o.name && o.time).slice(0, 2),
  };
  need(speed.time && speed.why, `"time" or "why" was missing.`);
  return speed;
}

export interface How {
  say: string;
  /** An example, or empty. */
  code: string;
  watch: string;
}

export function readHow(answer: string): How {
  const raw = json(answer);
  const how = { say: text(raw.say), code: code(raw.code), watch: text(raw.watch) };
  need(how.say, `"say" was missing.`);
  return how;
}

export interface Change {
  /** The lines of yours that change. */
  from: number;
  to: number;
  title: string;
  why: string;
  /** What takes their place. Empty when they just go. */
  code: string;
  /** Where that is in the better code, by line number. Empty when it isn't in there word for word. */
  lines: number[];
}

/** What could be better about a solution that works. */
export interface Review {
  verdict: string;
  /** Empty unless a faster way is known. */
  slow: string;
  good: string[];
  /** The whole solution, improved. Empty when nothing is worth changing. */
  better: string;
  changes: Change[];
  compare: { pick: "this" | "other" | "same"; say: string } | null;
}

/** Where a few lines are in some code, by line number. Indents don't count. */
function linesOf(part: string, whole: string): number[] {
  const a = part.split("\n").map((l) => l.trim()).filter(Boolean);
  const b = whole.split("\n").flatMap((l, i) => (l.trim() ? [{ text: l.trim(), n: i + 1 }] : []));
  const at = a.length ? b.findIndex((_, i) => a.every((l, k) => b[i + k]?.text === l)) : -1;
  return at < 0 ? [] : b.slice(at, at + a.length).map((l) => l.n);
}

export function readReview(answer: string, mine: string): Review {
  const raw = json(answer);
  const count = mine.split("\n").length;
  const better = code(raw.better);
  const changes = list(raw.changes)
    .filter((c) => Number.isInteger(c.from) && Number.isInteger(c.to) && (c.from as number) >= 1 && (c.from as number) <= (c.to as number) && (c.to as number) <= count && text(c.title) && text(c.why))
    .map((c) => ({ from: c.from as number, to: c.to as number, title: text(c.title), why: text(c.why), code: code(c.code), lines: linesOf(code(c.code), better) }))
    .slice(0, 6);
  const verdict = text(raw.verdict);
  need(verdict, `"verdict" was missing.`);
  need(!changes.length || better, `"better" was empty, but there are changes.`);
  need(changes.length || !better || sameCode(better, mine), `"better" is different from their code, but no change says how.`);
  const c = object(raw.compare);
  const pick = c.pick === "this" || c.pick === "other" || c.pick === "same" ? c.pick : null;
  return {
    verdict, slow: text(raw.slow), changes, better: changes.length ? better : "",
    good: (Array.isArray(raw.good) ? raw.good : []).map(text).filter(Boolean).slice(0, 3),
    compare: pick && text(c.say) ? { pick, say: text(c.say) } : null,
  };
}

export function readVerdict(answer: string, parts: number): Verdict {
  const raw = json(answer);
  need(Number.isInteger(raw.done), `"done" has to be a whole number.`);
  return { done: Math.max(0, Math.min(parts, raw.done as number)), say: text(raw.say) };
}
