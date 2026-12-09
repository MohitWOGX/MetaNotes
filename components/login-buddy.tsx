"use client";
import { useEffect, useRef } from "react";
import type { MascotMode } from "@/lib/login-buddy";
import "./login-buddy.css";

export function LoginBuddy({ mode }: { mode: MascotMode }) {
  const face = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function look(event: PointerEvent) {
      if (reduced.matches || event.pointerType === "touch") return;
      face.current?.style.setProperty("--gaze", ((event.clientX / innerWidth - .5) * 8) + "px");
    }
    window.addEventListener("pointermove", look, { passive: true });
    return () => window.removeEventListener("pointermove", look);
  }, []);
  return <div className="buddy" ref={face} data-mode={mode} aria-hidden="true"><div className="buddy-screen"><i/><i/></div></div>;
}
