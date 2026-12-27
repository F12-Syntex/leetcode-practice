export type Theme = "system" | "light" | "dark";
const KEY = "theme";

/** Runs before the first paint, so the page never flashes the wrong colours. */
export const THEME_SCRIPT = `try{const t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch{}`;

export function readTheme(): Theme {
  const t = document.documentElement.dataset.theme;
  return t === "light" || t === "dark" ? t : "system";
}

const watching = new Set<() => void>();
export const watchTheme = (changed: () => void) => {
  watching.add(changed);
  return () => void watching.delete(changed);
};

export function saveTheme(theme: Theme) {
  if (theme === "system") {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem(KEY);
  } else {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(KEY, theme);
  }
  watching.forEach((changed) => changed());
}
