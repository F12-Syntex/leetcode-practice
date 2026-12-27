import { completeAnyWord } from "@codemirror/autocomplete";
import { LanguageSupport, StreamLanguage, type StreamParser } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import type { Signature } from "@/lib/types";
import { pythonSuggestions } from "./python-suggest";
import { memberNames, scope } from "./suggest";

const simple = (parser: StreamParser<unknown>) => new LanguageSupport(StreamLanguage.define(parser));

/** Suggests words already in the code, for languages that come with no suggestions of their own. */
const withWords = (s: LanguageSupport): Extension => [s, s.language.data.of({ autocomplete: completeAnyWord })];

const js = async (typescript: boolean): Promise<Extension> => {
  const m = await import("@codemirror/lang-javascript");
  const s = m.javascript({ typescript });
  return [s, s.language.data.of({ autocomplete: m.scopeCompletionSource(scope()) }), s.language.data.of({ autocomplete: memberNames })];
};
/** Its own suggestions would offer Python's inner names after a dot, so only the language itself is used. */
const python = (lang: string) => async (signature: Signature | null): Promise<Extension> => {
  const { pythonLanguage } = await import("@codemirror/lang-python");
  return [new LanguageSupport(pythonLanguage), pythonLanguage.data.of({ autocomplete: pythonSuggestions(pythonLanguage.parser, lang, signature) })];
};
const clike = (name: "kotlin" | "csharp" | "scala" | "dart") => async () => withWords(simple((await import("@codemirror/legacy-modes/mode/clike"))[name]));

/** Colours, indents and suggestions for each language. Each one loads only when it is picked. */
const LOAD: Record<string, (signature: Signature | null) => Promise<Extension>> = {
  javascript: () => js(false),
  typescript: () => js(true),
  python: python("python"),
  python3: python("python3"),
  pythondata: python("pythondata"),
  java: () => import("@codemirror/lang-java").then((m) => withWords(m.java())),
  cpp: () => import("@codemirror/lang-cpp").then((m) => withWords(m.cpp())),
  c: () => import("@codemirror/lang-cpp").then((m) => withWords(m.cpp())),
  golang: () => import("@codemirror/lang-go").then((m) => m.go()),
  rust: () => import("@codemirror/lang-rust").then((m) => withWords(m.rust())),
  kotlin: clike("kotlin"),
  csharp: clike("csharp"),
  scala: clike("scala"),
  dart: clike("dart"),
  swift: () => import("@codemirror/legacy-modes/mode/swift").then((m) => withWords(simple(m.swift))),
  ruby: () => import("@codemirror/legacy-modes/mode/ruby").then((m) => withWords(simple(m.ruby))),
  racket: () => import("@codemirror/legacy-modes/mode/scheme").then((m) => withWords(simple(m.scheme))),
  erlang: () => import("@codemirror/legacy-modes/mode/erlang").then((m) => withWords(simple(m.erlang))),
};

/** With the problem's signature, suggestions know what the function is given. */
export const languageSupport = (langSlug: string, signature: Signature | null = null): Promise<Extension> => LOAD[langSlug]?.(signature) ?? Promise.resolve([]);

/** Languages with a full grammar. The others only have colours, which can't tell a mistake or a right indent. */
const PARSED = new Set(["javascript", "typescript", "python", "python3", "java", "cpp", "c", "golang", "rust"]);
export const isParsed = (langSlug: string) => PARSED.has(langSlug);

/** In Python the indents are the meaning, so they can't be worked out again from the rest. */
export const canTidy = (langSlug: string) => isParsed(langSlug) && !langSlug.startsWith("python");
