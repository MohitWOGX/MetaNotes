import { useSyncExternalStore } from "react";

type Theme = "light" | "dark" | "system";

function readTheme(): Theme | null {
  const theme = localStorage.getItem("metanotes-theme");
  return theme === "light" || theme === "dark" || theme === "system" ? theme : null;
}

function subscribe(listener: () => void) {
  window.addEventListener("metanotes-theme", listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener("metanotes-theme", listener);
    window.removeEventListener("storage", listener);
  };
}

export function useSiteTheme() {
  return useSyncExternalStore(subscribe, readTheme, () => null);
}

export function setSiteTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("metanotes-theme", theme);
  window.dispatchEvent(new Event("metanotes-theme"));
}
