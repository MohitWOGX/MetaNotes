import { SiteThemeButton } from "@/components/site-theme-button";
import NotebookStory from "@/components/notebook-story";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, ArrowUpRight, Layers3 } from "lucide-react";
import LandingPreview from "@/components/landing-preview";
import "./field.css";

export default function Welcome() {
  return (
    <div className="field">
      <a className="field-skip" href="#field-main">Skip to content</a>
      <header className="field-head field-wrap">
        <Link className="field-brand" href="/welcome"><Layers3 aria-hidden="true" />MetaNotes</Link>
        <nav aria-label="Main navigation"><a href="#workspace">Workspace</a><Link href="/auth">Sign in <ArrowUpRight size={15} /></Link><SiteThemeButton /></nav>
      </header>
      <main id="field-main">
        <div className="book-story"><section className="field-hero field-wrap">
          <div className="field-intro" data-enter>
            <h1>A notebook<br />for <em>what’s next.</em></h1>
            <p>Write down ideas, plan your day, and keep track of what you finish.</p>
            <div className="field-actions"><Link className="field-primary" href="/auth?mode=signup">Start a notebook <ArrowRight size={18}/></Link><Link className="field-demo" href="/demo">Try the demo <ArrowUpRight size={16}/></Link></div>
          </div>
          <NotebookStory><div className="field-cover" aria-label="Field notes notebook with an alpine woodcut on its cover" role="img">
            <Image src="/alpine-print.webp" alt="" fill sizes="(max-width: 760px) 92vw, 46vw" priority />
            <div className="field-cover-title" aria-hidden="true">Field<br /><i>notes</i></div>
            <div className="field-imprint" aria-hidden="true"><Layers3 size={17}/> MetaNotes</div>
            <div className="field-band" aria-hidden="true"/>
          </div>
          </NotebookStory><a className="field-turn" href="#workspace"><ArrowDown size={16}/> Inside the notebook</a>
        </section></div>
        <section className="field-work" id="workspace">
          <div className="field-wrap field-work-grid">
            <div><h2>Try the <em>planner.</em></h2><p>Check a task off today’s list, flip through the week, or mark a milestone on your roadmap. Try it here.</p></div>
            <LandingPreview />
          </div>
        </section>
        <section className="field-end field-wrap">
          <h2>Your notes,<br /><em>your space.</em></h2>
          <div><p>Your notes are private. You decide when to share them with AI.</p><Link className="field-primary" href="/auth?mode=signup">Open your notebook <ArrowRight size={18}/></Link></div>
        </section>
      </main>
      <footer className="field-foot field-wrap"><span className="field-brand"><Layers3/>MetaNotes</span><a href="#field-main">Back to top ↑</a></footer>
    </div>
  );
}
