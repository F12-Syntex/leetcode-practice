export type Theme = "system" | "light" | "dark";
const KEY = "theme";

/** The frame's colours, as in --app-frame. The desktop window colours its buttons to match. */
const FRAME = { light: "#ececec", dark: "#121212" };

/** Runs before the first paint, so the page never flashes the wrong colours. */
export const THEME_SCRIPT = `try{const t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;const m=document.createElement("meta");m.name="theme-color";m.id="chosen-theme";m.content=${JSON.stringify(FRAME)}[t];document.head.prepend(m)}}catch{}`;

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
  // The first matching tag wins, so this goes above the two that follow the system.
  document.getElementById("chosen-theme")?.remove();
  if (theme !== "system") document.head.prepend(Object.assign(document.createElement("meta"), { id: "chosen-theme", name: "theme-color", content: FRAME[theme] }));
  if (theme === "system") {
    delete document.documentElement.dataset.theme;
    localStorage.removeItem(KEY);
  } else {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(KEY, theme);
  }
  watching.forEach((changed) => changed());
}
