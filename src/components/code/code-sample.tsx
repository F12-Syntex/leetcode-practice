"use client";

import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { highlightCode } from "@lezer/highlight";
import { useEffect, useState } from "react";
import { cx } from "@/components/ui/cx";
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

interface LinesProps {
  code: string;
  langSlug: string;
  label: string;
  /** The number of the first line. */
  first?: number;
  /** Without line numbers there is more room for the code. */
  bare?: boolean;
  /** The step colour of each line, by its place in the code. Zero for none. */
  colors?: number[];
}

/** Code with its line numbers, and a colour on the lines that belong to something. */
export function CodeLines({ code, langSlug, label, first = 1, bare, colors = [] }: LinesProps) {
  const lines: Piece[][] = [[]];
  for (const [text, classes] of usePieces(code, langSlug)) {
    text.split("\n").forEach((part, i) => {
      if (i) lines.push([]);
      if (part) lines.at(-1)!.push([part, classes]);
    });
  }
  return (
    <pre tabIndex={0} aria-label={label} className="overflow-x-auto rounded-[9px] bg-(--code-bg) py-2 font-code text-[13px] leading-[1.6] text-(--code-fg) shadow-[inset_0_0_0_1px_var(--app-line)]">
      <code className="grid w-max min-w-full">
        {lines.map((pieces, i) => (
          <span key={i} data-step={colors[i] || undefined} className={cx("flex pr-3", bare && "pl-3", colors[i] > 0 && "cm-tint")}>
            {!bare && <span aria-hidden className="w-9 shrink-0 pr-3 text-right text-(--code-gutter) tabular-nums select-none">{first + i}</span>}
            <span className="whitespace-pre">{pieces.length ? draw(pieces) : " "}</span>
          </span>
        ))}
      </code>
    </pre>
  );
}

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
