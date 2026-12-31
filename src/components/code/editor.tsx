"use client";

import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap, closeCompletion, completionKeymap, selectedCompletion } from "@codemirror/autocomplete";
import { defaultKeymap, history, historyKeymap, indentWithTab, toggleComment } from "@codemirror/commands";
import { bracketMatching, foldedRanges, foldGutter, foldKeymap, indentOnInput, indentRange, indentUnit, unfoldEffect } from "@codemirror/language";
import { lintKeymap } from "@codemirror/lint";
import { closeSearchPanel, highlightSelectionMatches, openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorSelection, EditorState, Prec, StateEffect, StateField, Transaction, type Text } from "@codemirror/state";
import {
  crosshairCursor, Decoration, drawSelection, dropCursor, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers,
  rectangularSelection, WidgetType, type DecorationSet,
} from "@codemirror/view";
import { indentationMarkers } from "@replit/codemirror-indentation-markers";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type CSSProperties, type ReactNode, type Ref } from "react";
import { createPortal } from "react-dom";
import { JOIN, look, REVIEWED } from "./editor-theme";
import { EDGE, Float, FLOAT, FLOAT_FROM } from "./float";
import type { Signature } from "@/lib/types";
import type { Edit } from "@/lib/teach/lines";
import { AddedLines } from "./code-sample";
import { useEscape } from "@/components/ui/use-escape";
import { countFound, FindBar, type Found } from "./find-bar";
import { countGutter, dressed, dressField, type Dress } from "./editor-dress";
import { canTidy, isParsed, languageSupport } from "./languages";
import { Margin, type Card } from "./margin";
import { firstMistake, mistakes } from "./mistake";
import type { MenuSpot } from "./code-menu";

export interface EditorHandle {
  text: () => string;
  /** The first line that isn't finished or doesn't make sense to the language, or 0. */
  mistake: () => number;
  /** You are typing, and steps have no room beside the code, so new ones would push it around. */
  crowded: () => boolean;
  /** Swaps some lines for others, as one change that can be undone. */
  apply: (edits: Edit[]) => void;
  replaceAll: (code: string) => void;
  find: () => void;
  closeFind: () => void;
  /** The line the cursor is on. */
  line: () => number;
  /** Brings some lines into view. */
  show: (from: number, to: number) => void;
  comment: () => void;
  /** Sets every line to the indent its place in the code calls for. */
  tidy: () => void;
  /** Takes the highlight away, and leaves the cursor at its end. */
  settle: () => void;
  /** Copies what is highlighted, and removes it as well if asked to. */
  copy: (remove: boolean) => void;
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
  /** What the problem's function is given, for the suggestions. */
  signature: Signature | null;
  prefs: EditorPrefs;
  /** Where `children` go, between the lines of code. */
  note: NotePlace | null;
  children: ReactNode;
  /** What the lines themselves show, for the AI help. */
  dress: Dress | null;
  cards: Card[];
  /** Lines that would come after these ones. Zero is above the first. */
  added: { after: number; code: string }[];
  onChange: (code: string) => void;
  onRun: () => void;
  onSubmit: () => void;
  onAsk: () => void;
  /** Code was right-clicked, or the menu key was pressed. */
  onMenu: (spot: MenuSpot) => void;
  /** Where the question box is, and what is in it. */
  ask: { line: number; box: ReactNode } | null;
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

type Placed = { line: number | "end"; bad: boolean; host: HTMLElement } | null;
const placeNote = StateEffect.define<Placed>();
const placeAsk = StateEffect.define<Placed>();

/** The line that notes at the end go under: the last one with something on it. */
const lastLine = (doc: Text) => doc.lineAt(doc.toString().trimEnd().length);

/** Something under a line. Its place moves with the code around it, or stays under the last line. */
const under = (place: typeof placeNote, side: number) => StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(before, tr) {
    let marks = before.map(tr.changes);
    // Its line was deleted. What it says may still be wanted, so it stays where that line was.
    if (before.size && !marks.size) {
      before.between(0, tr.startState.doc.length, (_, to, mark) => {
        if (mark.spec.widget) marks = Decoration.set([mark.range(tr.state.doc.lineAt(tr.changes.mapPos(to)).to)]);
      });
    }
    if (tr.docChanged) {
      before.between(0, tr.startState.doc.length, (_, __, mark) => {
        if (mark.spec.atEnd) marks = Decoration.set([mark.range(lastLine(tr.state.doc).to)]);
      });
    }
    for (const e of tr.effects) {
      if (!e.is(place)) continue;
      if (!e.value) {
        marks = Decoration.none;
        continue;
      }
      const { line, bad, host } = e.value;
      const { doc } = tr.state;
      const n = line === "end" ? lastLine(doc).number : line;
      const at = doc.line(Math.max(1, Math.min(n, doc.lines)));
      const widget = Decoration.widget({ widget: new NoteWidget(host), block: true, side, atEnd: line === "end" }).range(at.to);
      marks = Decoration.set(bad ? [Decoration.line({ class: "cm-badLine" }).range(at.from), widget] : [widget]);
    }
    return marks;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const noteField = under(placeNote, 2);
const askField = under(placeAsk, 1);

interface Between {
  line: number;
  under: boolean;
  host: HTMLElement;
}
const placeCards = StateEffect.define<Between[]>();
const placeAdded = StateEffect.define<Between[]>();

/** Cards above or under their lines, for when there is no room beside them. */
const between = (place: typeof placeCards) => StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    marks = marks.map(tr.changes);
    for (const e of tr.effects) {
      if (!e.is(place)) continue;
      const { doc } = tr.state;
      marks = Decoration.set(e.value.map(({ line, under, host }) => {
        const at = doc.line(Math.max(1, Math.min(line, doc.lines)));
        return Decoration.widget({ widget: new NoteWidget(host), block: true, side: under ? 1 : -1 }).range(under ? at.to : at.from);
      }), true);
    }
    return marks;
  },
  provide: (f) => EditorView.decorations.from(f),
});

const cardField = between(placeCards);
const addedField = between(placeAdded);

/** The narrowest a card can be, and the room that is nice to have between it and the code. */
const CARD = 290;
const [NEAR, ROOM] = [16, 76];
/** Very short code still gets this much. */
const LEAST = 520;

/** How far from the left the cards can start without covering any code. Null when they have to go above their lines. */
function besideCode(v: EditorView, code: number, width: number): number | null {
  const longest = v.state.doc.toString().split("\n").reduce((n, l) => Math.max(n, l.length), 0) * v.defaultCharacterWidth;
  const start = code + longest + JOIN;
  const most = width - CARD - 12;
  if (start + NEAR > most) return null;
  // Values are written after the lines, so there is more room between when it can be spared.
  return Math.round(Math.min(most, Math.max(start + ROOM, LEAST)));
}

/** What a menu opened at `at` is about: the highlight if it was opened on it, or else that line. Null on an empty one. */
function pickAt(v: EditorView, at: number): MenuSpot["picked"] | null {
  const { doc } = v.state;
  const line = doc.lineAt(at);
  let { from, to } = v.state.selection.main;
  const kept = v.state.sliceDoc(from, to).trim() !== "" && line.to >= from && line.from <= to;
  if (!kept) {
    [from, to] = [line.from + line.text.length - line.text.trimStart().length, line.to];
    if (from >= to) return null;
    v.dispatch({ selection: { anchor: from, head: to } });
  }
  const text = v.state.sliceDoc(from, to);
  // Highlighting up to the start of a line doesn't mean that line.
  const [first, last] = [doc.lineAt(from + text.search(/\S/)), doc.lineAt(from + text.trimEnd().length)];
  const bit = text.trim();
  return { from: first.number, to: last.number, bit: first.number === last.number && bit !== first.text.trim() ? bit : "" };
}

const newHost = (name: string) => Object.assign(document.createElement("div"), { className: name });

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

/** With a word fully typed, Enter means a new line, not picking that same word from the list. */
const pastFullWord = (v: EditorView) => {
  const picked = selectedCompletion(v.state);
  const { head } = v.state.selection.main;
  if (picked && !picked.apply && v.state.wordAt(head)?.to === head && v.state.sliceDoc(v.state.wordAt(head)!.from, head) === picked.label) closeCompletion(v);
  return false;
};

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

export function Editor({ ref, initial, lang, signature, prefs, note, children, dress, cards, added, onChange, onRun, onSubmit, onAsk, onMenu, ask }: EditorProps) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const text = useRef(initial);
  const language = useRef(new Compartment());
  const wrapping = useRef(new Compartment());
  const measured = useRef(new Compartment());
  /** Find is drawn by React too, inside CodeMirror's own panel. Null while it is closed. */
  const [find, setFind] = useState<{ view: EditorView; host: HTMLElement; found: Found } | null>(null);
  /** The note is drawn in here by React, and CodeMirror puts this between its lines. */
  const [host] = useState(() => newHost("cm-note"));
  const [askHost] = useState(() => newHost("cm-note"));
  const [margin] = useState(() => newHost("cm-margin"));
  /** Inside the editor, so its colours reach what is in here, but outside what scrolls. */
  const [over] = useState(() => newHost("cm-over"));
  const [beside, setBeside] = useState<number | null>(null);
  const wide = beside !== null;
  const [roomy, setRoomy] = useState(false);
  /** Where the card that floats starts. Null when none does. */
  const floating = roomy && cards[0]?.float ? cards[0] : null;
  const inMargin = wide && !cards[0]?.float;
  const placeMargin = useRef(() => {});
  const fitRef = useRef(() => {});
  const counting = useRef(new Compartment());
  const events = useRef({ onChange, onRun, onSubmit, onAsk, onMenu });
  useEffect(() => {
    events.current = { onChange, onRun, onSubmit, onAsk, onMenu };
  });

  useEffect(() => {
    const run = (name: "onRun" | "onSubmit" | "onAsk") => () => {
      events.current[name]();
      return true;
    };
    /** From the keyboard it opens at the cursor. */
    const menuHere = (view: EditorView) => {
      const { head } = view.state.selection.main;
      const picked = pickAt(view, head);
      const at = view.coordsAtPos(head);
      if (picked && at) events.current.onMenu({ x: at.left, y: at.bottom, picked });
      return true;
    };
    const v = new EditorView({
      parent: box.current!,
      state: EditorState.create({
        doc: text.current,
        extensions: [
          // First, so these run before the suggestion list's own keys.
          Prec.highest(keymap.of([{ key: "Mod-Shift-Enter", run: run("onSubmit") }, { key: "Mod-Enter", run: run("onRun") }, { key: "Mod-i", run: run("onAsk") }, { key: "ContextMenu", run: menuHere }, { key: "Shift-F10", run: menuHere }, { key: "Mod-.", run: menuHere }, { key: "Enter", run: pastFullWord }])),
          counting.current.of([]), lineNumbers(), folding, highlightActiveLine(), highlightActiveLineGutter(), history(), indentOnInput(), bracketMatching(), closeBrackets(),
          drawSelection(), dropCursor(), rectangularSelection(), crosshairCursor(), EditorState.allowMultipleSelections.of(true),
          autocompletion({ icons: false }), indentUnit.of("    "), EditorState.tabSize.of(4), highlightSelectionMatches({ highlightWordAroundCursor: true, wholeWords: true }),
          guides, look, dressField, addedField, cardField, askField, noteField, roomBelow, language.current.of([]), wrapping.current.of([]), measured.current.of([]),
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
          keymap.of([
            { key: "Tab", run: acceptCompletion },
            ...closeBracketsKeymap, ...completionKeymap, ...searchKeymap, ...foldKeymap, ...lintKeymap, ...historyKeymap, ...defaultKeymap, indentWithTab,
          ]),
          EditorView.contentAttributes.of({ "aria-label": "Your code. Press Escape, then Tab to leave the editor." }),
          EditorView.domEventHandlers({
            contextmenu: (e, view) => {
              const picked = pickAt(view, view.posAtCoords({ x: e.clientX, y: e.clientY }, false));
              if (!picked) return false;
              e.preventDefault();
              events.current.onMenu({ x: e.clientX, y: e.clientY, picked });
              return true;
            },
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) {
              text.current = u.state.doc.toString();
              events.current.onChange(text.current);
            }
            if (u.geometryChanged || u.docChanged) {
              fitRef.current();
              placeMargin.current();
            }
          }),
        ],
      }),
    });
    view.current = v;
    v.scrollDOM.append(margin);
    v.dom.append(over);
    // The numbers are placed by measuring the code. The editor only measures its lines again when its own height or
    // theme changes, so when a font, a style or a note changes them later, swapping in an empty theme makes it look.
    const measure = () => v.dispatch({ effects: measured.current.reconfigure(EditorView.theme({})) });
    const resized = new ResizeObserver(measure);
    resized.observe(host);
    resized.observe(askHost);
    resized.observe(v.contentDOM.firstElementChild!);
    // On the page itself, because going over the code would otherwise draw everything again and again.
    const lit = (e: Event) => {
      const on = e.type.endsWith("out") ? null : (e.target as Element).closest<HTMLElement>("[data-step]");
      const step = on?.dataset.step;
      // A review only has one colour, so there is nothing to pick out.
      if (step && Number(step) !== REVIEWED) v.dom.dataset.lit = step;
      else delete v.dom.dataset.lit;
    };
    for (const e of ["pointerover", "pointerout", "focusin", "focusout"]) v.dom.addEventListener(e, lit);
    const fit = () => {
      const code = v.scrollDOM.querySelector<HTMLElement>(".cm-gutters")?.offsetWidth ?? 0;
      // The columns left of the code get wider with the counts, and notes start after them.
      box.current?.style.setProperty("--gutters", `${code}px`);
      // Without the scrollbar, or a note would be too wide by just that and the code would scroll sideways.
      box.current?.style.setProperty("--room", `${v.scrollDOM.clientWidth}px`);
      setRoomy(v.scrollDOM.clientWidth >= FLOAT_FROM);
      setBeside(besideCode(v, code, box.current?.clientWidth ?? 0));
    };
    fitRef.current = fit;
    const sized = new ResizeObserver(fit);
    sized.observe(box.current!);
    sized.observe(v.scrollDOM.querySelector(".cm-gutters")!);
    document.fonts.addEventListener("loadingdone", measure);
    return () => {
      resized.disconnect();
      sized.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
      v.destroy();
      view.current = null;
    };
  }, [host, askHost, margin, over]);

  useEffect(() => {
    let live = true;
    const extras = [isParsed(lang) ? mistakes(text.current) : [], canTidy(lang) ? keymap.of([{ key: "Shift-Alt-f", run: tidy }]) : []];
    void languageSupport(lang, signature).then((support) => live && view.current?.dispatch({ effects: language.current.reconfigure([support, extras]) }));
    return () => {
      live = false;
    };
  }, [lang, signature]);

  useEffect(() => view.current?.dispatch({ effects: wrapping.current.reconfigure(prefs.wrap ? EditorView.lineWrapping : []) }), [prefs.wrap]);
  useEffect(() => view.current?.requestMeasure(), [prefs.size]);

  useEffect(() => view.current?.dispatch({ effects: dressed(dress) }), [dress]);
  const counts = dress?.counts ?? null;
  useEffect(() => view.current?.dispatch({ effects: counting.current.reconfigure(countGutter(counts)) }), [counts]);

  const inline = inMargin || floating ? "" : cards.map((c) => `${c.key}:${c.float ? -c.to : c.line}`).join();
  const hosts = useMemo(() => (inline ? inline.split(",").map((c) => ({ line: Math.abs(Number(c.slice(c.lastIndexOf(":") + 1))), under: c.includes(":-"), host: newHost("cm-note") })) : []), [inline]);
  useEffect(() => {
    const v = view.current;
    v?.dispatch({ effects: placeCards.of(hosts) });
    const resized = new ResizeObserver(() => v?.dispatch({ effects: measured.current.reconfigure(EditorView.theme({})) }));
    hosts.forEach((h) => resized.observe(h.host));
    return () => resized.disconnect();
  }, [hosts]);

  const coming = added.map((a) => a.after).join();
  const addedHosts = useMemo(() => (coming ? coming.split(",").map((n) => ({ line: Number(n) || 1, under: n !== "0", host: newHost("cm-added") })) : []), [coming]);
  const addedCode = added.map((a) => a.code).join("\n");
  useEffect(() => {
    const v = view.current;
    v?.dispatch({ effects: placeAdded.of(addedHosts) });
    // They are drawn just after this, and then everything below has moved.
    const frame = requestAnimationFrame(() => v?.dispatch({ effects: measured.current.reconfigure(EditorView.theme({})) }));
    return () => cancelAnimationFrame(frame);
  }, [addedHosts, addedCode]);

  useEscape(find !== null, () => find && closeSearchPanel(find.view));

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

  const askLine = ask?.line;
  useEffect(() => {
    view.current?.dispatch({ effects: placeAsk.of(askLine === undefined ? null : { line: askLine, bad: false, host: askHost }) });
    if (askLine === undefined) return;
    const frame = requestAnimationFrame(() => askHost.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    return () => cancelAnimationFrame(frame);
  }, [askHost, askLine]);

  // Cards that come in above a note push it down, out of sight.
  const reading = wide || cards[0]?.float ? "" : (cards[0]?.key ?? "");
  useEffect(() => {
    if (!reading || !host.isConnected) return;
    const timer = setTimeout(() => host.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
    return () => clearTimeout(timer);
  }, [reading, host]);

  useImperativeHandle(ref, () => {
    const set = (from: number, to: number, insert: string) => view.current?.dispatch({ changes: { from, to, insert }, annotations: Transaction.userEvent.of("input") });
    const all = (code: string) => view.current && set(0, view.current.state.doc.length, code);
    return {
      text: () => text.current,
      mistake: () => {
        const at = view.current && isParsed(lang) ? firstMistake(view.current.state) : null;
        return at ? view.current!.state.doc.lineAt(at.from).number : 0;
      },
      crowded: () => !wide && (view.current?.hasFocus ?? false),
      apply: (edits) => {
        const doc = view.current?.state.doc;
        if (!doc) return;
        const changes = edits.map(({ from, to, code }) => {
          const [start, end] = [doc.line(from).from, doc.line(Math.min(to, doc.lines)).to];
          // Lines that only go take their line break with them.
          return code ? { from: start, to: end, insert: code } : { from: end === doc.length ? Math.max(0, start - 1) : start, to: Math.min(doc.length, end + 1) };
        });
        view.current?.dispatch({ changes, annotations: Transaction.userEvent.of("input") });
      },
      replaceAll: all,
      find: () => view.current && openSearchPanel(view.current),
      closeFind: () => view.current && closeSearchPanel(view.current),
      line: () => (view.current ? view.current.state.doc.lineAt(view.current.state.selection.main.head).number : 1),
      show: (from, to) => {
        const v = view.current;
        if (!v || from > v.state.doc.lines) return;
        const [a, b] = [v.state.doc.line(from).from, v.state.doc.line(Math.min(to, v.state.doc.lines)).to];
        v.dispatch({ effects: EditorView.scrollIntoView(EditorSelection.range(b, a), { y: "nearest", yMargin: 24 }) });
      },
      comment: () => view.current && toggleComment(view.current),
      tidy: () => view.current && tidy(view.current),
      settle: () => view.current?.dispatch({ selection: { anchor: view.current.state.selection.main.to } }),
      copy: (remove) => {
        const v = view.current;
        if (!v) return;
        const { from, to } = v.state.selection.main;
        void navigator.clipboard.writeText(v.state.sliceDoc(from, to)).then(() => remove && set(from, to, ""), () => {});
      },
      element: () => view.current?.contentDOM ?? null,
    };
  }, [lang, wide]);

  /** How far a line's colour goes: up to what is beside the code. Null when nothing is. */
  const free = floating ? `calc(var(--room) - ${FLOAT + EDGE + 8 + 14}px - var(--gutters))` : inMargin ? `calc(${beside - JOIN}px - var(--gutters))` : null;

  return (
    <>
      <div ref={box} style={{ "--code-size": `${prefs.size}px`, "--beside": inMargin && cards.length ? `${beside}px` : "var(--room)", "--line": free && cards.length ? free : "100%", "--band": free ?? "calc(100% - 8px)" } as CSSProperties} className="isolate h-full min-h-0 overflow-hidden" />
      {floating && createPortal(<Float view={view} card={floating} placeRef={placeMargin} />, over)}
      {find && createPortal(<FindBar view={find.view} found={find.found} />, find.host)}
      {note && createPortal(children, host)}
      {ask && createPortal(ask.box, askHost)}
      {added.map((a, i) => addedHosts[i] && createPortal(<AddedLines code={a.code} langSlug={lang} />, addedHosts[i].host, `added-${i}`))}
      {floating ? null : inMargin ? <Margin view={view} host={margin} cards={cards} placeRef={placeMargin} /> : cards.map((c, i) => hosts[i] && createPortal(c.node, hosts[i].host, c.key))}
    </>
  );
}
