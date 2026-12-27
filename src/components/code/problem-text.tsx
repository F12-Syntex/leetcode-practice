"use client";

import DOMPurify from "dompurify";
import { memo, useMemo, type MouseEvent } from "react";

const TAGS = ["p", "strong", "b", "em", "i", "code", "pre", "ul", "ol", "li", "sup", "sub", "br", "img", "span", "div", "table", "thead", "tbody", "tr", "th", "td", "u", "a"];

interface Props {
  html: string;
  /** Words that open a picture. */
  phrases?: string[];
  open?: number | null;
  onPhrase?: (i: number) => void;
}

/** Turns the first place each phrase is found into a button. The page is clean by now, and only text is moved. */
function withPhrases(html: string, phrases: string[], open: number | null): string {
  const page = new DOMParser().parseFromString(html, "text/html");
  phrases.forEach((phrase, i) => {
    const walk = page.createTreeWalker(page.body, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
      const at = node.data.replace(/\s/g, " ").toLowerCase().indexOf(phrase.toLowerCase());
      if (at < 0 || node.parentElement?.closest("button, a, pre")) continue;
      const words = node.splitText(at);
      words.splitText(phrase.length);
      const button = page.createElement("button");
      button.type = "button";
      button.className = "phrase";
      button.dataset.phrase = String(i);
      button.setAttribute("aria-pressed", String(i === open));
      words.replaceWith(button);
      button.append(words);
      break;
    }
  });
  return page.body.innerHTML;
}

/** The only place HTML from LeetCode reaches the page, after everything that could run has been taken out. */
export const ProblemText = memo(function ProblemText({ html, phrases, open = null, onPhrase }: Props) {
  const clean = useMemo(() => {
    const safe = DOMPurify.sanitize(html, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ["src", "alt", "href"], ALLOWED_URI_REGEXP: /^https:\/\//i });
    // LeetCode spaces things out with empty paragraphs.
    return safe.replace(/<p>(?:&nbsp;|\s)*<\/p>/g, "").replace(/<a /g, '<a target="_blank" rel="noreferrer" ').replace(/<img /g, '<img loading="lazy" referrerpolicy="no-referrer" ');
  }, [html]);
  const shown = useMemo(() => (phrases?.length ? withPhrases(clean, phrases, open) : clean), [clean, phrases, open]);
  const tapped = (e: MouseEvent) => {
    const button = (e.target as Element).closest<HTMLElement>("[data-phrase]");
    if (!button) return;
    const i = Number(button.dataset.phrase);
    const box = e.currentTarget;
    onPhrase?.(i);
    // The text is drawn again, so the focus has to be given back.
    requestAnimationFrame(() => box.querySelector<HTMLElement>(`[data-phrase="${i}"]`)?.focus());
  };
  return <div className="prose-app" onClick={tapped} dangerouslySetInnerHTML={{ __html: shown }} />;
});
