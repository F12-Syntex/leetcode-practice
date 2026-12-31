"use client";

import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { highlightCode } from "@lezer/highlight";
import { useEffect, useState } from "react";
import { CopyButton } from "./copy-button";
import { highlight } from "./editor-theme";
import { languageSupport } from "./languages";

type Piece = [text: string, classes: string];

/** The colours come from the same rules as the editor's, and the editor has put those on the page already. */
async function coloured(code: string, langSlug: string): Promise<Piece[]> {
  const state = EditorState.create({ doc: code, extensions: await languageSupport(langSlug) });
  const tree = ensureSyntaxTree(state, code.length, 200);
  if (!tree) return [[code, ""]];
  const pieces: Piece[] = [];
  highlightCode(code, tree, highlight, (text, classes) => pieces.push([text, classes]), () => pieces.push(["\n", ""]));
  return pieces;
}

function usePieces(code: string, langSlug: string): Piece[] {
  const [drawn, setDrawn] = useState<{ code: string; pieces: Piece[] } | null>(null);
  useEffect(() => {
    let live = true;
    void coloured(code, langSlug).then((pieces) => live && setDrawn({ code, pieces }));
    return () => {
      live = false;
    };
  }, [code, langSlug]);
  return drawn?.code === code ? drawn.pieces : [[code, ""]];
}

const draw = (pieces: Piece[]) => pieces.map(([text, classes], i) => (classes ? <span key={i} className={classes}>{text}</span> : text));

function byLine(pieces: Piece[]): Piece[][] {
  const lines: Piece[][] = [[]];
  for (const [text, classes] of pieces) {
    text.split("\n").forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines.at(-1)!.push([part, classes]);
    });
  }
  return lines;
}

/** New lines among the ones in the editor. */
export const AddedLines = ({ code, langSlug }: { code: string; langSlug: string }) =>
  byLine(usePieces(code, langSlug)).map((pieces, i) => (
    <div key={i}>
      <span className="sr-only">New: </span>
      {draw(pieces)}
    </div>
  ));

/** A piece of code to read. */
export const CodeLines = ({ code, langSlug, label }: { code: string; langSlug: string; label: string }) => (
  <pre tabIndex={0} aria-label={label} className="overflow-x-auto rounded-[9px] bg-(--code-bg) px-3 py-2 font-code text-[13px] leading-[1.6] text-(--code-fg) shadow-[inset_0_0_0_1px_var(--app-line)]">
    <code>{draw(usePieces(code, langSlug))}</code>
  </pre>
);

/** A few lines of code to read or copy. */
export function CodeSample({ code, langSlug }: { code: string; langSlug: string }) {
  const pieces = usePieces(code, langSlug);
  return (
    <div className="relative rounded-[9px] bg-(--code-bg) shadow-[inset_0_0_0_1px_var(--app-line)]">
      <pre tabIndex={0} aria-label="Example" className="overflow-x-auto rounded-[9px] py-2.5 pr-11 pl-3 font-code text-[13px] leading-[1.6] text-(--code-fg)">
        <code>{draw(pieces)}</code>
      </pre>
      <CopyButton label="Copy the example" text={() => code} className="absolute top-1 right-1" />
    </div>
  );
}
