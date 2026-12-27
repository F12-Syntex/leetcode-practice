import { code, json, list, need, object, text, texts } from "./answers";
import { namesMade } from "./meaning";
import { draw, isLive, readPicture, type PicturePlan } from "./picture";

export interface Question {
  ask: string;
  /** Exactly one has nothing wrong with it. */
  options: { text: string; wrong: string }[];
  why: string;
}

/** What the problem asks, before anything about how to solve it. */
export interface Goal {
  goal: string;
  given: string;
  wanted: string;
  input: PicturePlan;
  output: PicturePlan;
  /** Why that output is right for that input. */
  because: string;
  check: Question;
  /** What the check is about. */
  picture: PicturePlan;
}

/** What to write in a step that adds code. */
export interface Build {
  write: string;
  hint: string;
  shape: string;
  /** The whole solution as it stands after this step. */
  code: string;
  watch: string[];
}

export interface LessonStep {
  name: string;
  /** What is known by now, and what is missing. */
  sofar: string;
  next: string;
  terms: { word: string; means: string }[];
  picture: PicturePlan;
  /** When to show the picture, as an expression. Empty for the first moment it can be drawn. */
  when: string;
  question: Question | null;
  /** Null for a step that is only about working something out. */
  build: Build | null;
}

export interface Lesson {
  problem: Goal;
  /** As many as the problem needs, in the order it needs them. */
  steps: LessonStep[];
  idea: string;
  time: string;
  space: string;
  /** The finished solution in JavaScript, which the pictures come from. */
  run: string;
  /** What it runs on for the pictures. */
  input: string;
}

/** Said in another way, for when a step doesn't make sense. */
export interface Simpler {
  say: string;
  picture: PicturePlan;
  question: Question | null;
}

/** The steps that add code, which are the ones your own code can be held against. */
export const builds = (lesson: Lesson): Build[] => lesson.steps.flatMap((s) => s.build ?? []);

/** Where to carry on when the code already does the first `done` builds. */
export function stepAfter({ steps }: Lesson, done: number): number {
  let left = done;
  return left ? steps.findIndex((s) => s.build && --left === 0) + 1 : 0;
}

function readQuestion(value: unknown, where: string): Question | null {
  const raw = object(value);
  if (!text(raw.ask)) return null;
  const options = list(raw.options).map((o) => ({ text: text(o.text), wrong: text(o.wrong) })).filter((o) => o.text);
  need(options.length > 1 && options.filter((o) => !o.wrong).length === 1, `${where} needs exactly one option with an empty "wrong".`);
  return { ask: text(raw.ask), options, why: text(raw.why) };
}

function readGoal(value: unknown): Goal {
  const raw = object(value);
  const check = readQuestion(raw.check, `"problem"`);
  const goal = { goal: text(raw.goal), given: text(raw.given), wanted: text(raw.wanted), input: readPicture(raw.input), output: readPicture(raw.output), because: text(raw.because), picture: readPicture(object(raw.check).picture) };
  need(goal.goal && goal.given && goal.wanted && goal.because && check, `"problem" comes first and needs "goal", "given", "wanted", "because" and "check".`);
  return { ...goal, check: check! };
}

export function readLesson(answer: string): Lesson {
  const raw = json(answer);
  const problem = readGoal(raw.problem);
  const steps = list(raw.steps).map((s, i): LessonStep => {
    const where = `Step ${i + 1}`;
    const b = object(s.build);
    const build = text(b.write) || code(b.code) ? { write: text(b.write), hint: text(b.hint), shape: code(b.shape), code: code(b.code), watch: texts(b.watch).map((w) => w.replace(/^this\./, "")) } : null;
    const step = {
      name: text(s.name), sofar: text(s.sofar), next: text(s.next), picture: readPicture(s.picture), when: text(s.when).replace(/^=\s*/, ""),
      terms: list(s.terms).map((t) => ({ word: text(t.word), means: text(t.means) })).filter((t) => t.word && t.means),
      question: readQuestion(s.question, where), build,
    };
    need(step.name && step.next, `${where} is missing its "name" or "next".`);
    need(!build || (build.write && build.code), `${where} is missing "write" or "code" in its "build".`);
    need(build || step.question, `${where} needs a "question", a "build", or both.`);
    return step;
  });
  need(steps.at(-1)?.build, `The last step has to be a "build" with the finished code.`);
  return { problem, steps, idea: text(raw.idea), time: text(raw.time), space: text(raw.space), run: code(raw.run), input: text(raw.input) };
}

/** The problem out of a lesson that is still being written. It comes first, so there is something to read while the steps are made. */
export function readGoalEarly(sofar: string): Goal | null {
  const start = /"problem"\s*:\s*(?=\{)/.exec(sofar);
  if (!start) return null;
  const from = start.index + start[0].length;
  let depth = 0;
  for (const m of sofar.slice(from).matchAll(/"(?:[^"\\]|\\.)*"|[{}]/g)) {
    if (m[0] === "{") depth++;
    else if (m[0] === "}" && --depth === 0) {
      try {
        return readGoal(JSON.parse(sofar.slice(from, from + m.index + 1)));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export function readSimpler(answer: string): Simpler {
  const raw = json(answer);
  const simpler = { say: text(raw.say), picture: readPicture(raw.picture), question: readQuestion(raw.question, "It") };
  need(simpler.say, `"say" was missing.`);
  return simpler;
}

/** Ways of solving it. In the explanation of the problem, or the first thing said about it, they give the lesson away before it starts. */
const TOOLS = /\b(hash ?(?:map|set|table)s?|dictionar(?:y|ies)|heaps?|priority queues?|stacks?|queues?|recursi(?:on|ve|vely)|sort(?:s|ed|ing)?|pointers?|loops?|iterat\w+)\b/i;
/** Words that mean nothing until someone explains them. */
const JARGON = /\b(sliding window|two[- ]pointers?|binary search|prefix sums?|suffix sums?|bfs|dfs|breadth[- ]first|depth[- ]first|backtrack(?:ing)?|dynamic programming|memoi[sz](?:e|ed|ation)|greedy|invariants?|monotonic|union[- ]find|disjoint set|topological|in-?degrees?|tries?|signatures?|canonical|buckets?|amorti[sz]ed|sentinels?|dummy node|frontier|complements?|sub-?problems?|base case|recurrence)\b/gi;

const named = (words: string) => [...words.matchAll(/`([^`]+)`/g)].flatMap((m) => m[1].match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) ?? []);
const length = (words: string) => words.split(/\s+/).filter(Boolean).length;
const asked = (q: Question | null) => (q ? [q.ask, ...q.options.map((o) => o.text)] : []);
/** The values a picture takes from the code. */
const live = (plan: PicturePlan) => [...JSON.stringify(plan).matchAll(/"=((?:[^"\\]|\\.)*)"/g)].flatMap((m) => m[1].replace(/\\"[^"]*\\"/g, "").match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) ?? []);

interface About {
  title: string;
  /** The problem as it is written. */
  text: string;
}
const wordsOf = (about: About) => `${about.title} ${about.text}`.toLowerCase();
/** What gives the solution away, in words that are read before anything has led up to it. */
function tooEarly(where: string, words: string, given: string): string[] {
  const tool = TOOLS.exec(words)?.[0];
  return tool && !given.includes(tool.toLowerCase()) ? [`${where} mentions "${tool}". That is part of solving it, and nothing has led up to it yet.`] : [];
}

const openingOf = (problem: Goal) => [problem.goal, problem.given, problem.wanted, problem.because, ...asked(problem.check)].join(" ");

/** The same as `tripsOver`, for the explanation of the problem. */
export function tripsInGoal(problem: Goal, about: About): string[] {
  const out = tooEarly(`"problem"`, openingOf(problem), wordsOf(about));
  if (length(problem.goal) > 40) out.push(`"goal" is ${length(problem.goal)} words. Keep it under 30.`);
  for (const [name, plan] of [["input", problem.input], ["output", problem.output]] as const) {
    if (isLive(plan) || !draw(plan).length) out.push(`The picture for "${name}" in "problem" has to be drawn from fixed values.`);
  }
  return out;
}

/** Everything in a lesson that someone would trip over, in words the AI can act on. Empty when each step only uses what came before it. */
export function tripsOver(lesson: Lesson, about: About & { starter: string; lang: string }): string[] {
  const { problem, steps } = lesson;
  const given = wordsOf(about);
  const out = tripsInGoal(problem, about);
  out.push(...tooEarly("Step 1", [steps[0].sofar, steps[0].next, ...(steps[0].question ? [steps[0].question.ask] : [])].join(" "), given));

  /** Everything read by now, and every name the code has by now. */
  let read = `${given} ${openingOf(problem)} ${problem.check.why}`.toLowerCase();
  const all = namesMade(builds(lesson).at(-1)!.code, about.lang);
  let known = namesMade(about.starter, about.lang);
  steps.forEach((s, i) => {
    const where = `Step ${i + 1}`;
    const lead = [s.sofar, s.next, ...asked(s.question)].join(" ");
    const terms = s.terms.map((t) => t.word).join(" ").toLowerCase();
    const strange = new Set([...lead.matchAll(JARGON)].map((m) => m[0].toLowerCase()).filter((w) => !read.includes(w) && !terms.includes(w)));
    for (const w of strange) out.push(`${where} says "${w}" without explaining it. Use everyday words, or explain it in "terms".`);
    const unseen = new Set(named(lead).filter((w) => all.has(w) && !known.has(w)));
    for (const w of unseen) out.push(`${where} talks about \`${w}\`, which isn't in their code yet. Say what it is for instead.`);
    if (i > 0 && !s.sofar) out.push(`${where} needs "sofar", so that it follows from the one before.`);
    if (length(s.sofar) + length(s.next) > 75) out.push(`${where} has ${length(s.sofar) + length(s.next)} words before its question. Keep "sofar" and "next" under 25 words each.`);
    if (s.question && length(s.question.ask) > 35) out.push(`The question in ${where.toLowerCase()} is ${length(s.question.ask)} words. Keep it under 25.`);
    if (s.build) known = new Set([...known, ...namesMade(s.build.code, about.lang)]);
    const later = new Set(live(s.picture).filter((w) => all.has(w) && !known.has(w)));
    for (const w of later) out.push(`The picture in ${where.toLowerCase()} shows \`${w}\`, which only comes later. Draw it from what they have by then.`);
    read += ` ${lead} ${terms} ${s.question?.why ?? ""} ${s.build?.write ?? ""}`.toLowerCase();
  });
  return out;
}
