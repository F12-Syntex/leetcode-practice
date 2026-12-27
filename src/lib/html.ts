/** Problem HTML as plain text, for the AI and for reading the examples out of it. */
export function htmlToText(html: string): string {
  return html
    .replace(/<sup>(.*?)<\/sup>/g, "^$1")
    .replace(/<li>/g, "- ")
    .replace(/<\/(p|pre|li|ul|ol|div)>|<br\s*\/?>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
