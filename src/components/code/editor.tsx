"use client";

import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, Prec, StateEffect, StateField, Transaction } from "@codemirror/state";
import { Decoration, drawSelection, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers, WidgetType, type DecorationSet } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { languageSupport } from "./languages";

export interface EditorHandle {
  text: () => string;
  /** Swaps lines `from` to `to` for other code. It can be undone. */
  replaceLines: (from: number, to: number, code: string) => void;
  replaceAll: (code: string) => void;
}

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

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword], color: "var(--app-kw)" },
  { tag: [t.string, t.regexp, t.character], color: "var(--app-str)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--app-num)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.typeName, t.className], color: "var(--app-fn)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--app-mute)" },
]);

const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "13.5px", backgroundColor: "var(--app-bg)", color: "var(--app-fg)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-plex-mono), monospace", lineHeight: "21px", containerType: "inline-size" },
  // As wide as the editor, not the code, so a long answer wraps and stays put when long lines are scrolled.
  ".cm-note": { position: "sticky", left: "52px", width: "calc(100cqw - 60px)", scrollMarginBottom: "96px" },
  // Room at the end, so the last line can be scrolled clear of the dock.
  ".cm-content": { padding: "10px 0 110px", caretColor: "var(--app-fg)" },
  ".cm-line": { padding: "0 16px 0 6px" },
  ".cm-gutters": { backgroundColor: "var(--app-bg)", color: "var(--app-mute)", border: "none" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 10px 0 14px", minWidth: "40px" },
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--app-hover) 80%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--app-fg)" },
  ".cm-badLine": { backgroundColor: "var(--app-bad-tint)" },
  ".cm-cursor": { borderLeftColor: "var(--app-fg)" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": { background: "var(--app-ring)" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: "var(--app-tint)", outline: "none" },
  ".cm-tooltip": { backgroundColor: "var(--app-pop)", border: "none", borderRadius: "9px", boxShadow: "var(--shadow-float)", overflow: "hidden" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": { fontFamily: "var(--font-plex-mono), monospace" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { padding: "3px 10px 3px 4px" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "var(--app-tint)", color: "var(--app-fg)" },
});

export function Editor({ ref, initial, lang, note, children, onChange, onLine, onRun, onSubmit }: EditorProps) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const text = useRef(initial);
  const language = useRef(new Compartment());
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
          lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(), history(), drawSelection(), indentOnInput(), bracketMatching(),
          closeBrackets(), autocompletion({ icons: false }), indentUnit.of("    "), EditorState.tabSize.of(4), syntaxHighlighting(highlight),
          theme, noteField, language.current.of([]),
          Prec.highest(keymap.of([{ key: "Mod-Shift-Enter", run: run("onSubmit") }, { key: "Mod-Enter", run: run("onRun") }])),
          keymap.of([...closeBracketsKeymap, ...completionKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab]),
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
    // The note grows as its text arrives, and the lines below have to move down with it.
    const resized = new ResizeObserver(() => v.requestMeasure());
    resized.observe(host);
    return () => {
      resized.disconnect();
      v.destroy();
      view.current = null;
    };
  }, [host]);

  useEffect(() => {
    let live = true;
    void languageSupport(lang).then((support) => live && view.current?.dispatch({ effects: language.current.reconfigure(support) }));
    return () => {
      live = false;
    };
  }, [lang]);

  const line = note?.line;
  const bad = note?.bad ?? false;
  useEffect(() => {
    if (!view.current) return;
    view.current.dispatch({ effects: placeNote.of(line === undefined ? null : { line, bad, host }) });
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
    };
  }, []);

  return (
    <>
      <div ref={box} className="h-full min-h-0 overflow-hidden" />
      {note && createPortal(children, host)}
    </>
  );
}
