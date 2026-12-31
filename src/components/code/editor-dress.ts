import { gutter, GutterMarker, Decoration, EditorView, WidgetType, type DecorationSet } from "@codemirror/view";
import { StateEffect, StateField, type Range, type Text } from "@codemirror/state";
import { REVIEWED } from "./editor-theme";
import type { Held } from "@/lib/teach/held";

/** Everything the AI help shows on the lines themselves. */
export interface Dress {
  /** Lines the AI has read, and ones that changed since. */
  read: number[];
  changed: number[];
  /** The line to look at. */
  look: number | null;
  /** The lines in focus. The rest step back. */
  focus: number[] | null;
  /** The colour of the step each line belongs to, by line number. Zero for none. */
  steps: number[];
  held: Held[];
  /** Lines that would go, crossed out. */
  gone: number[];
  /** How often each line ran, by line number. */
  counts: number[] | null;
}

class HeldWidget extends WidgetType {
  constructor(readonly held: Held) {
    super();
  }
  eq(other: HeldWidget) {
    return JSON.stringify(other.held) === JSON.stringify(this.held);
  }
  toDOM() {
    const box = document.createElement("span");
    box.className = "cm-held";
    const add = (to: HTMLElement, tag: string, text: string) => to.appendChild(Object.assign(document.createElement(tag), { textContent: text }));
    for (const { name, now, was } of this.held.values) {
      const one = box.appendChild(document.createElement("span"));
      if (name) add(one, "span", `${name} `);
      if (was) {
        add(one, "s", was);
        one.append(" ");
      }
      add(one, "b", now);
    }
    return box;
  }
}

const setDress = StateEffect.define<Dress | null>();
export const dressed = (d: Dress | null) => setDress.of(d);

function decorate(d: Dress, doc: Text): DecorationSet {
  const marks: Range<Decoration>[] = [];
  const on = (n: number, name: string) => n >= 1 && n <= doc.lines && marks.push(Decoration.line({ class: name }).range(doc.line(n).from));
  d.read.forEach((n) => on(n, "cm-read"));
  d.changed.forEach((n) => on(n, "cm-unread"));
  if (d.look) on(d.look, "cm-look");
  if (d.focus) for (let n = 1; n <= doc.lines; n++) if (!d.focus.includes(n)) on(n, "cm-back");
  d.steps.forEach((color, n) => color && n <= doc.lines && marks.push(Decoration.line({ class: color === REVIEWED && !doc.line(n).text.trim() ? "cm-step cm-gap" : "cm-step", attributes: { "data-step": String(color) } }).range(doc.line(n).from)));
  for (const n of d.gone) {
    if (n < 1 || n > doc.lines) continue;
    const { from, to, text } = doc.line(n);
    // Not through the indent.
    if (text.trim()) marks.push(Decoration.mark({ class: "cm-gone" }).range(from + text.length - text.trimStart().length, to));
  }
  for (const h of d.held) if (h.line >= 1 && h.line <= doc.lines) marks.push(Decoration.widget({ widget: new HeldWidget(h), side: 1 }).range(doc.line(h.line).to));
  return Decoration.set(marks, true);
}

export const dressField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(marks, tr) {
    marks = marks.map(tr.changes);
    for (const e of tr.effects) if (e.is(setDress)) marks = e.value ? decorate(e.value, tr.state.doc) : Decoration.none;
    return marks;
  },
  provide: (f) => EditorView.decorations.from(f),
});

class CountMarker extends GutterMarker {
  constructor(readonly count: number, readonly most: number) {
    super();
  }
  eq(other: CountMarker) {
    return other.count === this.count && other.most === this.most;
  }
  toDOM() {
    const box = document.createElement("span");
    box.className = "cm-count";
    const bar = box.appendChild(document.createElement("i"));
    bar.style.width = `${Math.max(2, (this.count / this.most) * 30)}px`;
    box.append(short(this.count));
    return box;
  }
}
const short = (n: number) => (n < 10_000 ? String(n) : n < 1e6 ? `${Math.round(n / 1000)}k` : `${(n / 1e6).toFixed(1)}m`);

/** A column of its own left of the line numbers. */
export const countGutter = (counts: number[] | null) => {
  if (!counts) return [];
  const most = Math.max(1, ...counts.map((n) => n ?? 0));
  return gutter({
    class: "cm-counts",
    lineMarker: (view, line) => {
      const n = counts[view.state.doc.lineAt(line.from).number];
      return n ? new CountMarker(n, most) : null;
    },
  });
};
