/** Plain words from the AI. It puts code between backticks, and that is drawn as code. */
export const Words = ({ children }: { children: string }) =>
  children.split(/`([^`\n]+)`/).map((x, i) => (i % 2 ? <code key={i} className="rounded-[5px] bg-(--app-code) px-[0.3em] py-[0.05em] font-mono text-[0.92em] wrap-anywhere">{x}</code> : x));
