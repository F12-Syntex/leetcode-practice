"use client";

import DOMPurify from "dompurify";
import { memo, useMemo, type MouseEvent, type ReactNode } from "react";

const TAGS = ["p", "strong", "b", "em", "i", "code", "pre", "ul", "ol", "li", "sup", "sub", "br", "img", "span", "div", "table", "thead", "tbody", "tr", "th", "td", "u", "a"];
const BLOCKS = "p, li, td, th, div, body";

interface Props {
  html: string;
  /** Regular expressions for the words that can be explained. */
  phrases?: string[];
  open?: number | null;
  onPhrase?: (i: number) => void;
  /** What explains the open one. It goes right under the paragraph the words are in. */
  children?: ReactNode;
}

/** The text of each paragraph, with the pieces it is made of. Words can run on through code or bold. */
function paragraphs(page: Document) {
  const found = new Map<Element, { text: string; nodes: { node: Text; at: number }[] }>();
  const walk = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
    const block = node.parentElement!.closest(BLOCKS)!;
    if (node.parentElement!.closest("a, pre")) continue;
    const p = found.get(block) ?? { text: "", nodes: [] };
    p.nodes.push({ node, at: p.text.length });
    // Words that are a button already are left out, and nothing matches across them.
    p.text += node.parentElement!.closest("button") ? "\0".repeat(node.data.length) : node.data;
    found.set(block, p);
  }
  // The follow-up is about another problem, and explaining it here only confuses.
  return [...found.values()].filter((p) => !/^\s*follow[- ]?up/i.test(p.text));
}

/** Turns the first place each phrase is found into a button. The page is clean by now, and only text is moved. */
function withPhrases(html: string, phrases: string[], open: number | null): [string, string] {
  const page = new DOMParser().parseFromString(html, "text/html");
  let last: Element | null = null;
  phrases.forEach((phrase, i) => {
    for (const { text, nodes } of paragraphs(page)) {
      const match = new RegExp(phrase, "i").exec(text);
      if (!match?.[0]) continue;
      const end = match.index + match[0].length;
      const first = nodes.findLast((n) => n.at <= match.index)!;
      const final = nodes.findLast((n) => n.at < end)!;
      const range = page.createRange();
      range.setStart(first.node, match.index - first.at);
      range.setEnd(final.node, end - final.at);
      const button = page.createElement("button");
      button.type = "button";
      button.className = "phrase";
      button.dataset.phrase = String(i);
      button.setAttribute("aria-expanded", String(i === open));
      button.append(range.extractContents());
      range.insertNode(button);
      if (i === open) last = [...page.body.children].find((c) => c.contains(button)) ?? null;
      break;
    }
  });
  const all = [...page.body.childNodes];
  const cut = last ? all.indexOf(last) + 1 : all.length;
  const written = (nodes: ChildNode[]) => {
    const box = page.createElement("div");
    box.append(...nodes);
    return box.innerHTML;
  };
  return [written(all.slice(0, cut)), written(all.slice(cut))];
}

/** The only place HTML from LeetCode reaches the page, after everything that could run has been taken out. */
export const ProblemText = memo(function ProblemText({ html, phrases, open = null, onPhrase, children }: Props) {
  const clean = useMemo(() => {
    const safe = DOMPurify.sanitize(html, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ["src", "alt", "href"], ALLOWED_URI_REGEXP: /^https:\/\//i });
    // LeetCode spaces things out with empty paragraphs.
    return safe.replace(/<p>(?:&nbsp;|\s)*<\/p>/g, "").replace(/<a /g, '<a target="_blank" rel="noreferrer" ').replace(/<img /g, '<img loading="lazy" referrerpolicy="no-referrer" ');
  }, [html]);
  const [above, below] = useMemo(() => (phrases?.length ? withPhrases(clean, phrases, open) : [clean, ""]), [clean, phrases, open]);
  const tapped = (e: MouseEvent) => {
    const button = (e.target as Element).closest<HTMLElement>("[data-phrase]");
    if (!button) return;
    const i = Number(button.dataset.phrase);
    const box = e.currentTarget;
    onPhrase?.(i);
    // The text is drawn again, so the focus has to be given back.
    requestAnimationFrame(() => box.querySelector<HTMLElement>(`[data-phrase="${i}"]`)?.focus({ preventScroll: true }));
  };
  return (
    <div onClick={tapped}>
      <div className="prose-app" dangerouslySetInnerHTML={{ __html: above }} />
      {children}
      {below && <div className="prose-app mt-2.5" dangerouslySetInnerHTML={{ __html: below }} />}
    </div>
  );
});
