export interface Step {
  title: string;
  text: string;
}

/** Between two steps the model writes a line of dashes. Some leave it out and only write the heading. */
const BETWEEN = /\n[ \t]*-{3,}[ \t]*(?:\n|$)|\n(?=#{1,4} )/;
const HEADING = /^#{1,4}[ \t]+(.+?)[ \t]*#*(?:\n|$)/;

/** An answer as steps. It can be called while the answer is still coming in. */
export function toSteps(answer: string): Step[] {
  return `\n${answer}`
    .split(BETWEEN)
    // The start of a line of dashes or a heading that hasn't fully arrived.
    .map((part) => `\n${part}`.replace(/\n[ \t]*(-+|#+)[ \t]*$/, "").trim())
    .filter(Boolean)
    .map((part) => {
      const title = HEADING.exec(part);
      return title ? { title: title[1].replace(/\*\*/g, ""), text: part.slice(title[0].length).trim() } : { title: "", text: part };
    });
}

export const fromSteps = (steps: Step[]) => steps.map(({ title, text }) => (title ? `### ${title}\n${text}` : text)).join("\n---\n");

/** Steps for a plain text note, where Markdown would show as it is. */
export const plain = (answer: string) =>
  toSteps(answer)
    .map(({ title, text }) => (title ? `${title}. ${text}` : text))
    .join("\n\n")
    .replace(/^```.*\n?/gm, "")
    .replace(/\*\*|`/g, "")
    .trim();
