"use client";

import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from "@codemirror/commands";
import { bracketMatching, foldedRanges, foldGutter, foldKeymap, indentOnInput, indentRange, indentUnit, unfoldEffect } from "@codemirror/language";
import { lintKeymap } from "@codemirror/lint";
import { highlightSelectionMatches, openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState, Prec, StateEffect, StateField, Transaction } from "@codemirror/state";
import {
  crosshairCursor, Decoration, drawSelection, dropCursor, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers,
  rectangularSelection, WidgetType, type DecorationSet,
} from "@codemirror/view";
import { indentationMarkers } from "@replit/codemirror-indentation-markers";
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { look } from "./editor-theme";
import { countFound, FindBar, type Found } from "./find-bar";
import { canTidy, isParsed, languageSupport } from "./languages";
import { mistakes } from "./mistake";

export interface EditorHandle {
  text: () => string;
  /** Swaps lines `from` to `to` for other code. It can be undone. */
  replaceLines: (from: number, to: number, code: string) => void;
  replaceAll: (code: string) => void;
  find: () => void;
  comment: () => void;
  /** Sets every line to the indent its place in the code calls for. */
  tidy: () => void;
  element: () => HTMLElement | null;
}

export interface EditorPrefs {
  /** Text size in pixels. */
  size: number;
  wrap: boolean;
}

export const DEFAULT_PREFS: EditorPrefs = { size: 14, wrap: false };

export interface NotePlace {
  /** The line it sits under. "end" is the last line with code on it. */
  line: number | "end";
  /** Marks the line itself in red. */
  bad: boolean;
}

interface EditorProps {
  ref: Ref<EditorHandle>;
  /** Only read when the editor is made. Give the editor a new `key` to load other code. */
  initial: string;
  lang: string;
  prefs: EditorPrefs;
  /** Where `children` go, between the lines of code. */
  note: NotePlace | null;
  children: ReactNode;
  onChange: (code: string) => void;
  onLine: (line: number) => void;
  onRun: () => void;
  onSubmit: () => void;
}

class NoteWidget extends WidgetType {
  constructor(readonly host: HTMLElement) {
    super();
  }
  eq(other: NoteWidget) {
    return other.host === this.host;
  }
  toDOM() {
    return this.host;
  }
  ignoreEvent() {
    return true;
  }
}

const placeNote = StateEffect.define<{ line: number | "end"; bad: boolean; host: HTMLElement } | null>();

/** The note's place moves with the code around it. */
const noteField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    marks = marks.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(placeNote)) continue;
      if (!e.value) {
        marks = Decoration.none;
        continue;
      }
      const { line, bad, host } = e.value;
      const { doc } = tr.state;
      const n = line === "end" ? doc.lineAt(doc.toString().trimEnd().length).number : line;
      const at = doc.line(Math.max(1, Math.min(n, doc.lines)));
      const widget = Decoration.widget({ widget: new NoteWidget(host), block: true, side: 1 }).range(at.to);
      marks = Decoration.set(bad ? [Decoration.line({ class: "cm-badLine" }).range(at.from), widget] : [widget]);
    }
    return marks;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const CHEVRON = '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5"/></svg>';

const folding = foldGutter({
  markerDOM(open) {
    const el = document.createElement("span");
    el.className = "cm-fold";
    el.dataset.open = String(open);
    el.title = open ? "Fold" : "Unfold";
    el.innerHTML = CHEVRON;
    return el;
  },
});

const guides = (() => {
  const [plain, active] = ["var(--code-guide)", "var(--code-guide-on)"];
  return indentationMarkers({ colors: { light: plain, dark: plain, activeLight: active, activeDark: active } });
})();

/** Keeps a couple of lines in view below the cursor. */
const roomBelow = EditorView.scrollMargins.of(() => ({ bottom: 48 }));

const tidy = (v: EditorView) => {
  const changes = indentRange(v.state, 0, v.state.doc.length);
  if (!changes.empty) v.dispatch({ changes, userEvent: "indent" });
  return true;
};

/** Opens any fold over a line, so a note under it can be seen. */
const unfoldAt = (state: EditorState, line: number | "end") => {
  const at = line === "end" ? state.doc.length : state.doc.line(Math.max(1, Math.min(line, state.doc.lines))).from;
  const open: StateEffect<{ from: number; to: number }>[] = [];
  foldedRanges(state).between(0, state.doc.length, (from, to) => {
    if (line === "end" || (from <= at && to >= at)) open.push(unfoldEffect.of({ from, to }));
  });
  return open;
};

export function Editor({ ref, initial, lang, prefs, note, children, onChange, onLine, onRun, onSubmit }: EditorProps) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const text = useRef(initial);
  const language = useRef(new Compartment());
  const wrapping = useRef(new Compartment());
  const measured = useRef(new Compartment());
  /** Find is drawn by React too, inside CodeMirror's own panel. Null while it is closed. */
  const [find, setFind] = useState<{ view: EditorView; host: HTMLElement; found: Found } | null>(null);
  /** The note is drawn in here by React, and CodeMirror puts this between its lines. */
  const [host] = useState(() => {
    const el = document.createElement("div");
    el.className = "cm-note";
    return el;
  });
  const events = useRef({ onChange, onLine, onRun, onSubmit });
  useEffect(() => {
    events.current = { onChange, onLine, onRun, onSubmit };
  });

  useEffect(() => {
    const run = (name: "onRun" | "onSubmit") => () => {
      events.current[name]();
      return true;
    };
    const v = new EditorView({
      parent: box.current!,
      state: EditorState.create({
        doc: text.current,
        extensions: [
          lineNumbers(), folding, highlightActiveLine(), highlightActiveLineGutter(), history(), indentOnInput(), bracketMatching(), closeBrackets(),
          drawSelection(), dropCursor(), rectangularSelection(), crosshairCursor(), EditorState.allowMultipleSelections.of(true),
          autocompletion({ icons: false }), indentUnit.of("    "), EditorState.tabSize.of(4), highlightSelectionMatches({ highlightWordAroundCursor: true }),
          guides, look, noteField, roomBelow, language.current.of([]), wrapping.current.of([]), measured.current.of([]),
          search({
            top: true,
            createPanel: (view) => {
              const dom = document.createElement("div");
              return {
                dom,
                top: true,
                mount: () => setFind({ view, host: dom, found: countFound(view.state) }),
                update: (u) => {
                  if (u.docChanged || u.selectionSet || u.transactions.some((t) => t.effects.length)) setFind((f) => f && { ...f, found: countFound(u.state) });
                },
                destroy: () => setFind(null),
              };
            },
          }),
          Prec.highest(keymap.of([{ key: "Mod-Shift-Enter", run: run("onSubmit") }, { key: "Mod-Enter", run: run("onRun") }])),
          keymap.of([
            { key: "Tab", run: acceptCompletion },
            ...closeBracketsKeymap, ...completionKeymap, ...searchKeymap, ...foldKeymap, ...lintKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab,
          ]),
          EditorView.contentAttributes.of({ "aria-label": "Your code. Press Escape, then Tab to leave the editor." }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) {
              text.current = u.state.doc.toString();
              events.current.onChange(text.current);
            }
            if (u.docChanged || u.selectionSet) events.current.onLine(u.state.doc.lineAt(u.state.selection.main.head).number);
          }),
        ],
      }),
    });
    view.current = v;
    // The numbers are placed by measuring the code. The editor only measures its lines again when its own height or
    // theme changes, so when a font, a style or a note changes them later, swapping in an empty theme makes it look.
    const measure = () => v.dispatch({ effects: measured.current.reconfigure(EditorView.theme({})) });
    const resized = new ResizeObserver(measure);
    resized.observe(host);
    resized.observe(v.contentDOM.firstElementChild!);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      resized.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
      v.destroy();
      view.current = null;
    };
  }, [host]);

  useEffect(() => {
    let live = true;
    const extras = [isParsed(lang) ? mistakes(text.current) : [], canTidy(lang) ? keymap.of([{ key: "Shift-Alt-f", run: tidy }]) : []];
    void languageSupport(lang).then((support) => live && view.current?.dispatch({ effects: language.current.reconfigure([support, extras]) }));
    return () => {
      live = false;
    };
  }, [lang]);

  useEffect(() => view.current?.dispatch({ effects: wrapping.current.reconfigure(prefs.wrap ? EditorView.lineWrapping : []) }), [prefs.wrap]);
  useEffect(() => view.current?.requestMeasure(), [prefs.size]);

  const line = note?.line;
  const bad = note?.bad ?? false;
  useEffect(() => {
    if (!view.current) return;
    const unfold = line === undefined ? [] : unfoldAt(view.current.state, line);
    view.current.dispatch({ effects: [...unfold, placeNote.of(line === undefined ? null : { line, bad, host })] });
    if (line === undefined) return;
    const frame = requestAnimationFrame(() => host.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [host, line, bad]);

  useImperativeHandle(ref, () => {
    const set = (from: number, to: number, insert: string) => view.current?.dispatch({ changes: { from, to, insert }, annotations: Transaction.userEvent.of("input") });
    const all = (code: string) => view.current && set(0, view.current.state.doc.length, code);
    return {
      text: () => text.current,
      replaceLines: (from, to, code) => {
        const doc = view.current?.state.doc;
        if (doc) set(doc.line(from).from, doc.line(Math.min(to, doc.lines)).to, code);
      },
      replaceAll: all,
      find: () => view.current && openSearchPanel(view.current),
      comment: () => view.current && toggleComment(view.current),
      tidy: () => view.current && tidy(view.current),
      element: () => view.current?.contentDOM ?? null,
    };
  }, []);

  return (
    <>
      <div ref={box} style={{ "--code-size": `${prefs.size}px` } as CSSProperties} className="h-full min-h-0 overflow-hidden" />
      {find && createPortal(<FindBar view={find.view} found={find.found} />, find.host)}
      {note && createPortal(children, host)}
    </>
  );
}
