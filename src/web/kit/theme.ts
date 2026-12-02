// Borrowed from homelab's kit (packages/kit/src/web/theme.ts).
// This device's colour theme: the system's, or an override chosen in the app. theme.js applies it (before
// first paint, and again on every change); this only stores the choice and tells that script.
export type ThemeChoice = "system" | "light" | "dark";

const KEY = "theme";
export const THEME_EVENT = "theme-change";

export function getTheme(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function setTheme(choice: ThemeChoice) {
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Storage refused (a private window): the choice still applies until the page reloads.
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: choice }));
}
