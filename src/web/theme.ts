import { useSyncExternalStore } from "react";
import { cache } from "./api";
import { applyIcon } from "./appIcon";

export type Theme = "system" | "light" | "dark";
/** "new": openKYBERNA, black (or white) and ember with glass bars. "og": the original ink and ember. */
export type Ui = "new" | "og";

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const isDark = () => {
  const t = savedTheme();
  return t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
};

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  // Always an explicit data-theme, so the CSS only has to know "light" and "dark"; "system" is resolved here
  // (and again by the listener below whenever the system switches).
  const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  root.setAttribute("data-theme", dark ? "dark" : "light");
  root.classList.toggle("sp-light", false); // the splash stays dark: it is the brand screen
  document.querySelector('meta[name="theme-color"]:not([media])')?.setAttribute("content", dark ? "#000000" : "#ffffff");
  applyIcon();
}

// openKYBERNA was dark only; light came later. A new key, so an old "theme" from the original look
// (often "light" or "system") doesn't flip anyone out of dark: dark stays the default.
export const savedTheme = (): Theme => cache.get<Theme>("mode") ?? "dark";

export function setTheme(theme: Theme) {
  cache.set("mode", theme);
  applyTheme(theme);
  notify();
}

// One look since the openKYBERNA rebrand: a stored "og" is ignored (the style picker is gone from Nastavení).
export const savedUi = (): Ui => "new";

export function applyUi(ui: Ui) {
  document.documentElement.setAttribute("data-ui", ui);
  applyTheme(savedTheme());
}

export function setUi(ui: Ui) {
  cache.set("ui", ui);
  applyUi(ui);
  notify();
}

export const useUi = () => useSyncExternalStore(subscribe, savedUi);

/** Re-renders when the style, theme or icon changes (Settings previews). */
export const useLook = () => useSyncExternalStore(subscribe, () => `${savedUi()}|${savedTheme()}|${cache.get<string>("icon") ?? "auto"}`);
export const lookChanged = notify;

// "Automaticky" follows the system: the icon and theme-color must follow it too.
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
  if (savedTheme() === "system") applyTheme("system");
  notify();
});
