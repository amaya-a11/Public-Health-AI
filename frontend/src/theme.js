import { useEffect, useState } from "react";

// App-wide light/dark theme: saved per browser, defaults to the system setting on the first visit,
// and applied to <body data-theme> so every page (including login) uses it.
const KEY = "ph_theme";
const EVENT = "ph-theme-change";

function readSaved() {
  try {
    const t = localStorage.getItem(KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

export function getInitialTheme() {
  return readSaved() || (window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark");
}

export function applyTheme(theme) {
  document.body.setAttribute("data-theme", theme);
  document.documentElement.style.colorScheme = theme; // native form controls and scrollbars follow
}

export function setTheme(theme) {
  applyTheme(theme);
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode: the theme still applies for this visit */
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: theme }));
}

// Every toggle on the page stays in sync
export function useTheme() {
  const [theme, setState] = useState(() => document.body.getAttribute("data-theme") || getInitialTheme());
  useEffect(() => {
    const onChange = (e) => setState(e.detail);
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, []);
  return [theme, () => setTheme(theme === "dark" ? "light" : "dark")];
}
