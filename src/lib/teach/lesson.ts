import type { Word } from "../glossary";
import type { Trace } from "../run/moments";
import { code, json, list, need, object, text, texts, type Raw } from "./answers";
import { evaluate, holds } from "./expression";
import { draw, readPicture, show, type Picture, type PicturePlan } from "./picture";

/** The parts of a lesson the AI writes one by one, so that the first is there within seconds. */
export type Piece = "meet" | "think" | "make";
export type PhaseId = "words" | "problem" | "first" | "idea" | "film" | "write" | "cost";

/** Every lesson goes the same way. The AI only fills it in. */
export const PHASES: { id: PhaseId; name: string; piece: Piece }[] = [
  { id: "words", name: "Words", piece: "meet" },
  { id: "problem", name: "Problem", piece: "meet" },
  { id: "first", name: "Simple way", piece: "think" },
  { id: "idea", name: "Better idea", piece: "think" },
  { id: "film", name: "Watch it", piece: "make" },
  { id: "write", name: "Write it", piece: "make" },
  { id: "cost", name: "Cost", piece: "think" },
];

export interface Question {
  ask: string;
  picture: PicturePlan;
  /** Exactly one has nothing wrong with it. */
  options: { text: string; wrong: string }[];
  why: string;
}

export interface Sample {
  say: string;
  picture: PicturePlan;
}

/** A word the problem uses, with something that is one and something that isn't. */
export interface Term {
  word: string;
  means: string;
  yes: Sample | null;
  no: Sample | null;
}

/** What the problem asks, before anything about how to solve it. */
export interface Goal {
  goal: string;
  given: string;
  wanted: string;
  input: PicturePlan;
  output: PicturePlan;
  /** The example done by hand, one thing at a time. */
  hand: Sample[];
  check: Question | null;
}

/** The solution most people think of first. */
export interface First {
  name: string;
  how: string;
  picture: PicturePlan;
  code: string;
  time: string;
  /** Which work it does over and over. */
  slow: string;
}

export interface Idea {
  title: string;
  /** What you can see in the example. */
  notice: string;
  /** How that saves the work. */
  use: string;
  picture: PicturePlan;
  /** Tools it needs, for a memory that is rusty. */
  terms: { word: string; means: string }[];
  check: Question | null;
}

export interface Cost {
  time: string;
  timeWhy: string;
  space: string;
  spaceWhy: string;
  /** What is easy to get wrong. */
  traps: string[];
}

export interface Meet {
  words: Term[];
  problem: Goal;
}
export interface Think {
  /** Null when the first thing you'd think of is already the best. */
  first: First | null;
  idea: Idea;
  cost: Cost;
  /** The finished solution. */
  code: string;
  /** The same in JavaScript, when their language can't run here. */
  run: string;
  /** What it runs on to be watched. */
  input: string;
}

/** A few lines to write. */
export interface Build {
  name: string;
  why: string;
  write: string;
  hint: string;
  shape: string;
  /** The whole solution as it stands after this. */
  code: string;
  watch: string[];
}
/** What to say while a line runs, with `{expressions}` for what the code holds. */
interface Caption {
  line: number;
  when: string;
  say: string;
}
export interface Make {
  picture: PicturePlan;
  says: Caption[];
  parts: Build[];
}

/** Said in another way, for when something doesn't make sense. */
export interface Simpler {
  say: string;
  picture: PicturePlan;
  question: Question | null;
}

function readQuestion(value: unknown): Question | null {
  const raw = object(value);
  const options = list(raw.options).map((o) => ({ text: text(o.text), wrong: text(o.wrong) })).filter((o) => o.text);
  // The explaining has been done by then, so a question that doesn't work is only left out.
  if (!text(raw.ask) || options.length < 2 || options.filter((o) => !o.wrong).length !== 1) return null;
  return { ask: text(raw.ask), picture: readPicture(raw.picture), options, why: text(raw.why) };
}

function readSample(value: unknown): Sample | null {
  const raw = object(value);
  const sample = { say: text(raw.say), picture: readPicture(raw.picture) };
  return sample.say ? sample : null;
}
const isThere = <T>(x: T | null): x is T => x !== null;

const READ = {
  words: (v: unknown): Term[] => {
    need(Array.isArray(v), `"words" has to be a list, or [] when there is nothing to explain.`);
    return list(v).map((w) => ({ word: text(w.word), means: text(w.means), yes: readSample(w.yes), no: readSample(w.no) })).filter((w) => w.word && w.means);
  },
  problem: (v: unknown): Goal => {
    const raw = object(v);
    const goal = { goal: text(raw.goal), given: text(raw.given), wanted: text(raw.wanted), input: readPicture(raw.input), output: readPicture(raw.output), hand: (Array.isArray(raw.hand) ? raw.hand : []).map(readSample).filter(isThere), check: readQuestion(raw.check) };
    need(goal.goal && goal.given && goal.wanted, `"problem" needs "goal", "given" and "wanted".`);
    need(draw(goal.input).length && draw(goal.output).length, `"input" and "output" in "problem" have to be pictures with fixed values.`);
    need(goal.hand.length > 1, `"hand" in "problem" needs the example worked out in at least two steps.`);
    return goal;
  },
  first: (v: unknown): First | null => {
    if (v === null) return null;
    const raw = object(v);
    const first = { name: text(raw.name), how: text(raw.how), picture: readPicture(raw.picture), code: code(raw.code), time: text(raw.time), slow: text(raw.slow) };
    need(first.name && first.how && first.time && first.slow, `"first" needs "name", "how", "time" and "slow", or has to be null.`);
    return first;
  },
  idea: (v: unknown): Idea => {
    const raw = object(v);
    const idea = { title: text(raw.title), notice: text(raw.notice), use: text(raw.use), picture: readPicture(raw.picture), terms: list(raw.terms).map((t) => ({ word: text(t.word), means: text(t.means) })).filter((t) => t.word && t.means), check: readQuestion(raw.check) };
    need(idea.title && idea.notice && idea.use, `"idea" needs "title", "notice" and "use".`);
    return idea;
  },
  cost: (v: unknown): Cost => {
    const raw = object(v);
    const cost = { time: text(raw.time), timeWhy: text(raw.timeWhy), space: text(raw.space), spaceWhy: text(raw.spaceWhy), traps: texts(raw.traps) };
    need(cost.time && cost.timeWhy && cost.space && cost.spaceWhy, `"cost" needs "time", "timeWhy", "space" and "spaceWhy".`);
    return cost;
  },
};

export function readMeet(answer: string): Meet {
  const raw = json(answer);
  return { words: READ.words(raw.words), problem: READ.problem(raw.problem) };
}

export function readThink(answer: string): Think {
  const raw = json(answer);
  const think = { first: READ.first(raw.first), idea: READ.idea(raw.idea), cost: READ.cost(raw.cost), code: code(raw.code), run: code(raw.run), input: text(raw.input) };
  need(think.code, `"code" was empty. It has to be the finished solution.`);
  return think;
}

/** `finished` is the solution the parts lead up to, whatever the last one says. */
export function readMake(answer: string, finished: string): Make {
  const raw = json(answer);
  const film = object(raw.film);
  const parts = list(raw.parts).map((p): Build => ({
    name: text(p.name), why: text(p.why), write: text(p.write), hint: text(p.hint), shape: code(p.shape), code: code(p.code), watch: texts(p.watch).map((w) => w.replace(/^(?:this|self)\./, "")),
  }));
  need(parts.length, `"parts" was empty.`);
  parts.at(-1)!.code = finished;
  parts.forEach((p, i) => need(p.name && p.write && p.code, `Part ${i + 1} is missing its "name", "write" or "code".`));
  return { picture: readPicture(film.picture), says: list(film.says).map((s) => ({ line: Number(s.line), when: text(s.when).replace(/^=\s*/, ""), say: text(s.say) })).filter((s) => s.say), parts };
}

export function readSimpler(answer: string): Simpler {
  const raw = json(answer);
  const simpler = { say: text(raw.say), picture: readPicture(raw.picture), question: readQuestion(raw.question) };
  need(simpler.say, `"say" was missing.`);
  return simpler;
}

/** The fields that are finished in an answer that is still being written. */
function finished(sofar: string): Raw {
  const start = sofar.indexOf("{");
  if (start < 0) return {};
  let depth = 0;
  let end = -1;
  for (const m of sofar.slice(start).matchAll(/"(?:[^"\\]|\\.)*(?:"|$)|[{}[\],]/g)) {
    if (m[0] === "{" || m[0] === "[") depth++;
    else if (m[0] === "}" || m[0] === "]") depth--;
    if (depth === 1 && m[0] === ",") end = start + m.index;
    if (depth === 0) return {};
  }
  if (end < 0) return {};
  try {
    return object(JSON.parse(`${sofar.slice(start, end)}}`));
  } catch {
    return {};
  }
}

type Early = { [K in keyof typeof READ]?: ReturnType<(typeof READ)[K]> };
/** The phases that can already be read while the rest is being written. */
export function readEarly(sofar: string): Early {
  const raw = finished(sofar);
  const out: Record<string, unknown> = {};
  for (const [key, read] of Object.entries(READ)) {
    if (!(key in raw)) continue;
    try {
      out[key] = read(raw[key]);
    } catch {
      // The whole answer is looked at once it is there.
    }
  }
  return out;
}

/** The app's own words come first, because they are there at once. Then the ones that belong to this problem. */
export function allWords(own: Word[], more: Term[]): Term[] {
  const mine = own.map((w): Term => ({ word: w.word, means: w.say, yes: { say: "", picture: readPicture(w.picture) }, no: null }));
  return [...mine, ...more.filter((t) => !own.some((w) => new RegExp(`^(?:${w.find})$`, "i").test(t.word)))];
}

export interface Frame {
  say: string;
  drawings: Picture;
}
const MOST_FRAMES = 60;

/** The solution running on the example, as pictures with something said about each. Only the lines that have something said about them are shown. */
export function filmOf({ picture, says }: Make, trace: Trace): Frame[] {
  const out: Frame[] = [];
  let last = "";
  for (const { line, vars } of trace.moments) {
    const caption = says.find((s) => s.line === line && (!s.when || holds(s.when, vars)));
    if (!caption) continue;
    try {
      const say = caption.say.replace(/\{([^{}]+)\}/g, (_, x: string) => show(evaluate(x, vars), 60));
      const frame = { say, drawings: draw(picture, vars) };
      const key = JSON.stringify(frame);
      if (key !== last && frame.drawings.length) out.push(frame);
      last = key;
    } catch {
      // It talks about something that isn't there yet.
    }
    if (out.length === MOST_FRAMES) break;
  }
  return out;
}
