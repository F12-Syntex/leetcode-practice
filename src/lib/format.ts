import { daysBetween } from "./schedule";

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export function ago(then: number, now: number): string {
  const d = daysBetween(then, now);
  if (d <= 0) return "Today";
  if (d === 1) return "Yesterday";
  if (d < 14) return `${d} days ago`;
  if (d < 60) return `${Math.round(d / 7)} weeks ago`;
  if (d < 700) return `${Math.round(d / 30)} months ago`;
  return `${Math.round(d / 365)} years ago`;
}

export function redo(dueIn: number | null): string {
  if (dueIn === null) return "";
  if (dueIn < 0) return `${plural(-dueIn, "day")} late`;
  if (dueIn === 0) return "Today";
  if (dueIn === 1) return "Tomorrow";
  return `In ${dueIn} days`;
}

export function minutes(m: number | null): string {
  if (m === null) return "";
  if (m < 60) return `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
}

export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return s < 3600 ? `${Math.floor(s / 60)}:${pad(s % 60)}` : `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};

export const count = plural;

const LANGUAGES: Record<string, string> = { cpp: "C++", csharp: "C#", golang: "Go", python: "Python 2", python3: "Python", javascript: "JavaScript", typescript: "TypeScript", php: "PHP", mysql: "MySQL" };

/** LeetCode's short name for a language, as people write it. */
export const languageName = (slug: string) => LANGUAGES[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1);

export const dayAndTime = (t: number) =>
  new Date(t).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** The slug in a LeetCode link, or null. */
export const slugFromLink = (text: string) => /leetcode\.(?:com|cn)\/problems\/([a-z0-9-]+)/i.exec(text)?.[1].toLowerCase() ?? null;
