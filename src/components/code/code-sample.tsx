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

/** A few lines of code to read or copy. */
export function CodeSample({ code, langSlug }: { code: string; langSlug: string }) {
  const [drawn, setDrawn] = useState<{ code: string; pieces: Piece[] } | null>(null);
  useEffect(() => {
    let live = true;
    void coloured(code, langSlug).then((pieces) => live && setDrawn({ code, pieces }));
    return () => {
      live = false;
    };
  }, [code, langSlug]);
  const pieces = drawn?.code === code ? drawn.pieces : [[code, ""] as Piece];
  return (
    <div className="relative rounded-[9px] bg-(--code-bg) shadow-[inset_0_0_0_1px_var(--app-line)]">
      <pre tabIndex={0} aria-label="Example" className="overflow-x-auto rounded-[9px] py-2.5 pr-11 pl-3 font-code text-[13px] leading-[1.6] text-(--code-fg)">
        <code>{pieces.map(([text, classes], i) => (classes ? <span key={i} className={classes}>{text}</span> : text))}</code>
      </pre>
      <CopyButton label="Copy the example" text={() => code} className="absolute top-1 right-1" />
    </div>
  );
}
