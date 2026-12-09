"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Image from "next/image";
import { MetaMark } from "@/components/meta-mark";
import { CalendarDays, ListChecks, NotebookPen, Plus } from "lucide-react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

const task = "Pick three screens for the demo";
const followup = "Show the daily plan, the note editor, and the roadmap.";
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function NoteBody() {
  const editor = useEditor({
    extensions: [StarterKit],
    editable: false,
    immediatelyRender: false,
    content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: followup }] }] },
  });
  return <EditorContent editor={editor} />;
}

export function StoryPlate({ step }: { step?: number }) {
  const live = step === undefined;
  const showNote = live || step === 1;
  const showPlan = live || step === 2 || step === 3;
  return (
    <div className={live ? "folio" : "folio folio-static"} data-step={step} aria-hidden={live || undefined}>
      <div className="folio-object">
        {showNote || showPlan ? (
          <div className="folio-page">
            {showNote && (
              <div className="folio-note">
                <span className="folio-label"><NotebookPen size={16} /> Notes</span>
                <strong className="folio-title">Workspace launch</strong>
                <span className="folio-tools" aria-hidden="true"><b>B</b><i>I</i><span>H2</span><ListChecks size={16} /></span>
                {live ? <NoteBody /> : <p>{followup}</p>}
              </div>
            )}
            {showPlan && (
              <div className="folio-plan">
                <span className="folio-label"><CalendarDays size={16} /> Wednesday, December 9</span>
                <strong className="folio-title">Today’s plan</strong>
                <div className="folio-progress">
                  <span className="folio-pending">0 of 1 complete</span>
                  <span className="folio-complete">1 of 1 complete</span>
                  <div className="folio-progress-track"><span /></div>
                </div>
                <span className="folio-add"><Plus size={16} /> Add task</span>
              </div>
            )}
            <div className="folio-task">
              <span className="folio-check">
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                  <path d="m3 8 3 3 7-7" pathLength="1" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span className="folio-task-text">{task}</span>
            </div>
          </div>
        ) : null}
        {(live || step === 0) && (
          <div className="folio-lid">
            <div className="folio-cover">
              <div className="cover-drawing">
                <Image className="writer-thinks" src="/writer-thinks.webp" alt="" fill sizes="(max-width: 760px) 60vw, 36vw" preload={live} />
                {live && <Image className="writer-closes" src="/writer-closes.webp" alt="" fill sizes="(max-width: 760px) 60vw, 36vw" />}
              </div>
              <span className="folio-cover-title">Notes<br /><i>&amp; plans</i></span>
              <span className="folio-imprint"><MetaMark size={16} /> MetaNotes</span>
              <span className="folio-band" />
            </div>
            {live && (
              <div className="folio-verso">
                <Image className="writer-writes" src="/writer-writes.webp" alt="" fill sizes="(max-width: 760px) 48vw, 26vw" />
                <div className="folio-source">
                  <span className="folio-label"><NotebookPen size={16} /> Notes</span>
                  <strong className="folio-title">Workspace launch</strong>
                  <p>{followup}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function LaunchStory({ children }: { children: ReactNode }) {
  const story = useRef<HTMLDivElement>(null);
  const visual = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = story.current;
    const stage = visual.current;
    if (!root || !stage) return;
    const chapters = [...root.querySelectorAll<HTMLElement>(".launch-chapter")];
    const motion = matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 620px)");
    let frame = 0;

    function paint() {
      frame = 0;
      if (!root || !stage || !motion.matches) return;
      const center = innerHeight / 2;
      const bounds = chapters.map((chapter) => chapter.getBoundingClientRect());
      const between = (index: number) => {
        const first = bounds[index].bottom - bounds[index].height * .22;
        const second = bounds[index + 1].top + bounds[index + 1].height * .24;
        const amount = clamp((center - first) / Math.max(1, second - first));
        return amount * amount * (3 - 2 * amount);
      };

      const open = between(0);
      const plan = between(1);
      const check = between(2);
      const last = bounds[3];
      const close = clamp((center - (last.top + last.height * .67)) / (last.height * .15));
      stage.style.setProperty("--turn", `${-165 * open * (1 - close)}deg`);
      stage.style.setProperty("--spread", String(open * (1 - close)));
      stage.style.setProperty("--note", String(1 - plan));
      stage.style.setProperty("--plan", String(plan));
      stage.style.setProperty("--write", String(clamp(open * 1.5 - .35)));
      stage.style.setProperty("--check", String(check));
      stage.style.setProperty("--draw", String(1 - check));
      root.style.setProperty("--paper-reveal", `${(1 - plan * (1 - close)) * 100}%`);
      stage.style.setProperty("--detail-scale", String(1 + .08 * check * (1 - close)));
      stage.toggleAttribute("data-closed-pose", close >= .42);
      stage.toggleAttribute("data-planner-pose", plan >= .5);
      stage.style.setProperty("--add-cue", String(Math.sin(plan * Math.PI)));
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }
    function syncMotion() {
      if (!root) return;
      root.toggleAttribute("data-scroll", motion.matches);
      schedule();
    }
    syncMotion();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    motion.addEventListener("change", syncMotion);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      motion.removeEventListener("change", syncMotion);
    };
  }, []);

  return (
    <div className="launch-story field-wrap" ref={story}>
      <div className="launch-paper" aria-hidden="true" />
      <div className="launch-stage" ref={visual}><StoryPlate /></div>
      <div className="launch-chapters">{children}</div>
    </div>
  );
}
