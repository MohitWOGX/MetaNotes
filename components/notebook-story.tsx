"use client";
import { useEffect, useRef, type ReactNode } from "react";

const clamp = (v: number) => Math.max(0, Math.min(1, v));

export default function NotebookStory({children}: {children: ReactNode}) {
  const stage = useRef<HTMLDivElement>(null);
  const stroke = useRef<SVGPathElement>(null);
  const pen = useRef<SVGGElement>(null);
  useEffect(() => {
    const book = stage.current!;
    const story = book.closest(".book-story")!;
    const ink = stroke.current!;
    const length = ink.getTotalLength();
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function paint() {
      frame = 0;
      const bounds = story.getBoundingClientRect();
      const sticky = story.firstElementChild!;
      const p = reduced.matches ? 0 : clamp(-bounds.top / Math.max(1,bounds.height - sticky.clientHeight));
      const open = Math.min(clamp(p / .26), clamp((1-p) / .23));
      const written = clamp((p-.28)/.45);
      book.style.setProperty("--turn",(-163*open)+"deg");
      book.style.setProperty("--scale",String(1-.48*open));
      book.style.setProperty("--shift",(24*open)+"%");
      ink.style.strokeDashoffset = String(1-written);
      const point = ink.getPointAtLength(length*written);
      pen.current?.setAttribute("transform",`translate(${point.x} ${point.y})`);
      pen.current?.setAttribute("opacity", p>.25 && p<.76 ? "1":"0");
    }
    function queue(){ if (!frame) frame=requestAnimationFrame(paint); }
    paint();
    window.addEventListener("scroll",queue,{passive:true});
    window.addEventListener("resize",queue);
    reduced.addEventListener("change",queue);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener("scroll",queue);window.removeEventListener("resize",queue);reduced.removeEventListener("change",queue);};
  },[]);
  return <div className="book-stage" ref={stage} aria-hidden="true"><div className="book-body">
    <div className="book-paper"><span>Today’s note</span>
    <svg viewBox="0 0 170 95"><path ref={stroke} d="M16 72 Q22 44 33 18 C11 26 9 53 31 44 C61 34 59 6 34 18 M40 62 C53 54 75 8 65 18 C57 22 42 65 53 61 Q58 61 66 50 C71 39 82 42 78 49 C66 72 56 59 73 47 L81 43 Q69 69 85 57 L97 43 L91 61 Q112 32 108 48 Q98 70 118 54" pathLength="1" fill="none" stroke="#782b34" strokeWidth="2.8" strokeLinecap="round" strokeDasharray="1" strokeDashoffset="1"/><g ref={pen} opacity="0"><path d="M0 0l3-12 25-34 6 5-26 35z" fill="#57252a"/><path d="M0 0l3-12 5 6z" fill="#bd965f"/></g></svg></div>
    <div className="book-lid">{children}<div className="book-inside"/></div></div></div>;
}
