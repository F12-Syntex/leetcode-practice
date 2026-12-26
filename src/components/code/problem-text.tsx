"use client";

import DOMPurify from "dompurify";
import { useMemo } from "react";

const TAGS = ["p", "strong", "b", "em", "i", "code", "pre", "ul", "ol", "li", "sup", "sub", "br", "img", "span", "div", "table", "thead", "tbody", "tr", "th", "td", "u", "a"];

/** The only place HTML from LeetCode reaches the page, after everything that could run has been taken out. */
export function ProblemText({ html }: { html: string }) {
  const clean = useMemo(() => {
    const safe = DOMPurify.sanitize(html, { ALLOWED_TAGS: TAGS, ALLOWED_ATTR: ["src", "alt", "href"], ALLOWED_URI_REGEXP: /^https:\/\//i });
    // LeetCode spaces things out with empty paragraphs.
    return safe.replace(/<p>(?:&nbsp;|\s)*<\/p>/g, "").replace(/<a /g, '<a target="_blank" rel="noreferrer" ').replace(/<img /g, '<img loading="lazy" referrerpolicy="no-referrer" ');
  }, [html]);
  return <div className="prose-app" dangerouslySetInnerHTML={{ __html: clean }} />;
}
