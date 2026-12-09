"use client";

import { SunMoon } from "lucide-react";
import { revealTheme } from "@/lib/ink-reveal";
import { setSiteTheme } from "@/lib/site-theme";

export function SiteThemeButton() {
  return (
    <button type="button" className="icon-button theme-control" aria-label="Toggle theme" onClick={(event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const next = (document.documentElement.dataset.theme === "light" || (document.documentElement.dataset.theme === "system" && matchMedia("(prefers-color-scheme: light)").matches)) ? "dark" : "light";
      revealTheme(() => setSiteTheme(next), { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, false);
    }}>
      <SunMoon size={17} />
    </button>
  );
}

