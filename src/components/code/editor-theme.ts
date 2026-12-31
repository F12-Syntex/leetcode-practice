import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

/** Every colour here is a `--code-*` token in globals.css, so a new look for the app never has to touch this file. */
export const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.modifier, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.self], color: "var(--code-keyword)" },
  { tag: [t.string, t.special(t.string), t.regexp, t.character, t.escape], color: "var(--code-string)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--code-number)" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.standard(t.variableName)], color: "var(--code-function)" },
  { tag: [t.function(t.definition(t.variableName)), t.function(t.definition(t.propertyName)), t.definition(t.className)], color: "var(--code-function)", fontWeight: "600" },
  { tag: [t.typeName, t.className, t.namespace, t.standard(t.typeName)], color: "var(--code-type)" },
  { tag: [t.operator, t.punctuation, t.bracket, t.separator], color: "var(--code-punctuation)" },
  { tag: [t.comment, t.lineComment, t.blockComment, t.docComment], color: "var(--code-comment)", fontStyle: "italic" },
  { tag: [t.meta, t.annotation], color: "var(--code-comment)" },
]);

/** Widths of the two columns left of the code, in the editor's own text size. */
const NUMBERS = 2.9;
const FOLDS = 1.3;

/** The room between the code and the steps, where each one is joined to its lines. */
export const JOIN = 32;

/** The colour of the lines a review is about: amber, for where to look. The steps have 1 to 6. */
export const REVIEWED = 7;

/** Pointing at a step or at its lines lights up both. */
const steps = Object.fromEntries(
  [1, 2, 3, 4, 5, 6].flatMap((n) => [
    [`[data-step="${n}"]`, { "--step": `var(--app-step-${n})` }],
    [`&[data-lit="${n}"] [data-step="${n}"]`, { "--lit": "26%" }],
  ]),
);

const theme = EditorView.theme({
  ...steps,
  [`[data-step="${REVIEWED}"]`]: { "--step": "var(--app-mark-strong)" },
  ".cm-line.cm-step": {
    backgroundImage: "linear-gradient(color-mix(in srgb, var(--step) var(--lit, 12%), transparent) 0 0)",
    backgroundSize: "var(--band) 100%",
    backgroundRepeat: "no-repeat",
    boxShadow: "inset 3px 0 0 var(--step)",
  },
  ".cm-line.cm-step.cm-look": { "--step": "var(--app-mark-strong)", "--lit": "28%" },
  ".cm-line.cm-step.cm-badLine": { "--step": "var(--app-bad)", "--lit": "24%" },
  // Only the edge runs on past a blank line.
  ".cm-line.cm-step.cm-gap": { backgroundImage: "none" },
  // A box round the same words, because a grey one muddies the colour behind it.
  ".cm-step .cm-selectionMatch, .cm-look .cm-selectionMatch, .cm-badLine .cm-selectionMatch": { backgroundColor: "transparent", boxShadow: "inset 0 0 0 1px color-mix(in srgb, currentColor 32%, transparent)" },
  "[data-changed] & .cm-badLine:not(.cm-step)": { "--fill": "transparent" },
  ".cm-join": { fill: "color-mix(in srgb, var(--step) var(--lit, 12%), transparent)", transition: "d 200ms" },
  ".cm-card": { backgroundColor: "color-mix(in srgb, var(--step) var(--lit, 12%), var(--code-bg))" },
  ".cm-number": { backgroundColor: "var(--step)", color: "var(--app-on-step)" },
  "&": { height: "100%", fontSize: "var(--code-size)", backgroundColor: "var(--code-bg)", color: "var(--code-fg)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-code)", fontVariantLigatures: "none", lineHeight: "1.65", containerType: "inline-size" },
  // As wide as the editor, not the code, so a long answer wraps and stays put when long lines are scrolled.
  // The flow root keeps the note's margins inside it, so the line numbers below stay level with their lines.
  ".cm-note": { display: "flow-root", position: "sticky", left: "var(--gutters)", width: "calc(var(--beside, 100%) - var(--gutters) - 8px)", scrollMarginBottom: "48px" },
  // The steps beside the code. They scroll with it.
  ".cm-margin": { position: "absolute", top: "0", left: "var(--beside)", right: "12px", zIndex: "50" },
  ".cm-read": { boxShadow: "inset 2px 0 0 var(--app-edge)" },
  ".cm-unread": { boxShadow: "none", backgroundImage: "linear-gradient(var(--app-mark-strong) 55%, transparent 0)", backgroundSize: "2px 6px", backgroundRepeat: "repeat-y" },
  ".cm-back > *, .cm-back": { color: "var(--code-gutter)" },
  ".cm-back span": { color: "inherit !important", fontWeight: "inherit !important" },
  ".cm-line.cm-look:not(.cm-step)": { "--fill": "var(--app-mark)", boxShadow: "inset 2px 0 0 var(--app-mark-strong)" },
  ".cm-gone, .cm-gone span": { color: "var(--code-gutter) !important", fontWeight: "inherit !important" },
  ".cm-gone": { textDecoration: "line-through", textDecorationColor: "var(--app-mute)" },
  // New lines that aren't in the code yet, drawn as if they were.
  ".cm-added > div": {
    "--step": "var(--app-mark-strong)", padding: "0 16px 0 6px", whiteSpace: "pre", minHeight: "1.65em", boxShadow: "inset 3px 0 0 var(--step)",
    backgroundImage: "linear-gradient(color-mix(in srgb, var(--step) 16%, transparent) 0 0)", backgroundSize: "var(--band) 100%", backgroundRepeat: "no-repeat",
  },
  ".cm-held": { marginLeft: "18px", display: "inline-flex", gap: "12px", fontFamily: "var(--font-sans)", fontSize: "13px", color: "var(--app-mute)", whiteSpace: "nowrap" },
  ".cm-held b": { fontFamily: "var(--font-code)", fontWeight: "600", color: "var(--app-fg)" },
  ".cm-look .cm-held, .cm-look .cm-held b": { color: "var(--app-mark-ink)" },
  ".cm-counts .cm-gutterElement": { minWidth: "72px" },
  ".cm-count": { display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "5px", paddingLeft: "6px", fontSize: "12px", color: "var(--app-mute)" },
  ".cm-count i": { height: "8px", borderRadius: "2px", backgroundColor: "var(--app-mark-strong)" },
  // Room at the end, so the last line can be scrolled up from the edge.
  ".cm-content": { padding: "14px 0 48px", caretColor: "var(--code-caret)" },
  ".cm-line": { padding: "0 16px 0 6px" },
  ".cm-cursor": { borderLeft: "2px solid var(--code-caret)", marginLeft: "-1px" },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": { background: "var(--code-selection)" },

  ".cm-gutters": { backgroundColor: "var(--code-bg)", color: "var(--code-gutter)", border: "none" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 0.3em 0 0.8em", minWidth: `${NUMBERS}em`, fontVariantNumeric: "tabular-nums" },
  ".cm-foldGutter .cm-gutterElement": { width: `${FOLDS}em`, display: "grid", placeItems: "center" },
  ".cm-fold": { width: "100%", display: "grid", placeItems: "center", cursor: "pointer", opacity: "0", transition: "opacity 120ms" },
  ".cm-fold svg": { width: "0.75em", height: "0.75em" },
  ".cm-fold[data-open=false] svg": { transform: "rotate(-90deg)" },
  ".cm-gutters:hover .cm-fold, .cm-fold[data-open=false]": { opacity: "1" },
  "@media (hover: none)": { ".cm-fold": { opacity: "1" } },
  ".cm-foldPlaceholder": { margin: "0 3px", padding: "0 6px", border: "none", borderRadius: "5px", backgroundColor: "var(--code-match)", color: "var(--code-punctuation)" },

  // The line you're on only gets a band when it has no colour of its own, and none of them run on behind the cards.
  ".cm-activeLine": { backgroundColor: "transparent" },
  ".cm-line.cm-activeLine:not(.cm-step, .cm-look, .cm-badLine)": { "--fill": "var(--code-line)" },
  ".cm-line:not(.cm-step)": { backgroundImage: "linear-gradient(var(--fill, transparent) 0 0)", backgroundSize: "var(--line, 100%) 100%", backgroundRepeat: "no-repeat" },
  ".cm-activeLineGutter": { backgroundColor: "transparent", color: "var(--code-fg)" },
  ".cm-line.cm-badLine:not(.cm-step)": { "--fill": "var(--app-bad-tint)", boxShadow: "inset 2px 0 0 var(--app-bad)" },
  ".cm-matchingBracket, &.cm-focused .cm-matchingBracket": { backgroundColor: "var(--code-match)", boxShadow: "inset 0 0 0 1px var(--code-guide-on)", borderRadius: "3px", outline: "none" },
  ".cm-nonmatchingBracket, &.cm-focused .cm-nonmatchingBracket": { backgroundColor: "transparent", color: "var(--app-bad)" },
  ".cm-selectionMatch": { backgroundColor: "var(--code-match)", borderRadius: "3px" },
  ".cm-searchMatch": { backgroundColor: "var(--code-found)", borderRadius: "3px" },
  ".cm-searchMatch-selected": { backgroundColor: "var(--code-found)", boxShadow: "0 0 0 1.5px var(--code-fg)" },
  ".cm-lintRange-error": { backgroundImage: "none", textDecoration: "underline wavy var(--app-bad) 1px", textUnderlineOffset: "3px" },

  // Find sits over the corner of the code, so opening it never pushes the lines down.
  ".cm-panels": { backgroundColor: "transparent", color: "inherit" },
  ".cm-panels.cm-panels-top": { padding: "8px 16px 0", display: "flex", justifyContent: "flex-end", border: "none" },

  ".cm-tooltip": { backgroundColor: "var(--app-pop)", color: "var(--app-fg)", border: "none", borderRadius: "9px", boxShadow: "var(--shadow-float)", overflow: "hidden" },
  ".cm-tooltip.cm-tooltip-lint": { fontFamily: "var(--font-sans)", fontSize: "13px" },
  ".cm-diagnostic, .cm-diagnostic-error": { padding: "7px 11px", border: "none" },
  ".cm-tooltip.cm-tooltip-autocomplete": { padding: "4px" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul": { fontFamily: "var(--font-code)", fontSize: "13px", maxHeight: "224px", minWidth: "230px", maxWidth: "min(460px, 92vw)" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li": { display: "flex", alignItems: "center", height: "28px", padding: "0 9px", borderRadius: "6px" },
  ".cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]": { backgroundColor: "color-mix(in srgb, var(--app-fg) 13%, transparent)", color: "var(--app-fg)" },
  ".cm-completionMatchedText": { textDecoration: "none", fontWeight: "700" },
  ".cm-completionDetail": { marginLeft: "auto", paddingLeft: "18px", fontFamily: "var(--font-sans)", fontSize: "12px", fontStyle: "normal", color: "var(--app-mute)", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis" },
});

export const look = [theme, syntaxHighlighting(highlight)];
