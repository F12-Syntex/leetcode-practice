import { ensureSyntaxTree } from "@codemirror/language";
import { linter } from "@codemirror/lint";
import type { EditorState } from "@codemirror/state";

/** Where the code first stops making sense to the language, or null. */
export function firstMistake(state: EditorState): { from: number; to: number } | null {
  const tree = ensureSyntaxTree(state, state.doc.length, 60);
  if (!tree) return null;
  let found: { from: number; to: number } | null = null;
  tree.iterate({
    enter: (n) => {
      if (found) return false;
      if (n.type.isError) found = { from: n.from, to: n.to };
    },
  });
  if (!found) return null;
  // Something missing has no width of its own, so mark the last thing written before it.
  let { from, to } = found as { from: number; to: number };
  if (from === to) {
    const before = state.sliceDoc(0, from).trimEnd().length;
    [from, to] = before ? [before - 1, before] : [0, Math.min(1, state.doc.length)];
  }
  return { from, to: Math.min(to, state.doc.lineAt(from).to) };
}

const lineAt = (s: EditorState) => s.doc.lineAt(s.selection.main.head).number;

/** Underlines the first mistake after a pause, but never on the line being written. */
export const mistakes = (untouched: string) =>
  linter(
    ({ state }) => {
      const at = state.doc.toString() === untouched ? null : firstMistake(state);
      if (!at || state.doc.lineAt(at.from).number === lineAt(state)) return [];
      return [{ ...at, severity: "error", message: "Something is missing or out of place here." }];
    },
    { delay: 700, needsRefresh: (u) => lineAt(u.startState) !== lineAt(u.state) },
  );
