import NoteToTaskPreview from "@/components/note-to-task-preview";
import { SiteThemeButton } from "@/components/site-theme-button";
import { MetaMark } from "@/components/meta-mark";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react";
import { LaunchStory, StoryPlate } from "./launch-story";
import "./field.css";

export default function Welcome() {
  return (
    <div className="field">
      <a className="field-skip" href="#field-main">Skip to content</a>
      <header className="field-head field-wrap">
        <Link className="field-brand" href="/welcome"><MetaMark />MetaNotes</Link>
        <nav aria-label="Main navigation">
          <Link href="/auth">Sign in</Link>
          <Link className="field-header-cta" href="/auth?mode=signup">Sign up <ArrowUpRight size={15} /></Link>
          <SiteThemeButton />
        </nav>
      </header>
      <main id="field-main">
        <LaunchStory>
          <section className="launch-chapter" id="intro">
            <div className="launch-copy" data-enter>
              <h1>Notes and your <em>daily plan</em></h1>
              <p>Write down an idea, give it a place in your day, and see what you finish.</p>
              <div className="field-actions">
                <Link className="field-primary" href="/demo">Try the workspace <ArrowRight size={18} /></Link>
              </div>
              <a className="field-turn" href="#notes"><ArrowDown size={16} /> Open the notebook</a>
            </div>
            <StoryPlate step={0} />
          </section>
          <section className="launch-chapter" id="notes">
            <div className="launch-copy">
              <h2>Write down the idea</h2>
              <p>Start a note called “Workspace launch.” The editor lets you add headings and lists as the idea takes shape.</p>
            </div>
            <StoryPlate step={1} />
          </section>
          <section className="launch-chapter" id="plan">
            <div className="launch-copy">
              <h2>Give it a place in your day</h2>
              <p>Turn a line from your note into a task. Open the source note from Today whenever you need more context.</p>
              <NoteToTaskPreview />
            </div>
            <StoryPlate step={2} />
          </section>
          <section className="launch-chapter" id="finish">
            <div className="launch-copy">
              <h2>See what you got done</h2>
              <p>Check off the task. Today updates the completed count and progress bar, and the finished task stays on the list.</p>
            </div>
            <StoryPlate step={3} />
          </section>
        </LaunchStory>
        <section className="launch-signup">
          <div className="field-wrap launch-signup-grid">
            <div>
              <h2>Pick up where you left off</h2>
              <p>Link a task to its note, sketch on the whiteboard, or map out what you want to learn next.</p>
            </div>
            <div className="field-actions">
              <Link href="/demo" className="field-primary">Explore the workspace <ArrowRight size={18} /></Link>
              <Link href="/auth" className="field-demo">Sign in <ArrowUpRight size={16} /></Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="field-foot field-wrap">
        <span className="field-brand"><MetaMark />MetaNotes</span>
        <Link href="/developer">Developer <ArrowUpRight size={14} /></Link>
        <a href="#intro">Back to top ↑</a>
      </footer>
    </div>
  );
}
