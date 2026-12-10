import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { MetaMark } from "@/components/meta-mark";
import { SiteThemeButton } from "@/components/site-theme-button";
import "./developer.css";

export const metadata: Metadata = {
  title: "Developer | MetaNotes",
  description: "Meet Mohit, the developer behind MetaNotes, and explore the project on GitHub.",
  other: { "page-type": "software", "site-kind": "software" },
};

export default function DeveloperPage() {
  return (
    <div className="developer-page">
      <header className="developer-header developer-wrap">
        <Link href="/welcome" className="developer-brand"><MetaMark /> MetaNotes</Link>
        <SiteThemeButton />
      </header>
      <main className="developer-main developer-wrap">
        <div className="developer-copy" data-enter>
          <p className="developer-role">Developer of MetaNotes</p>
          <h1>Hi, I’m Mohit.</h1>
          <p className="developer-intro">I built MetaNotes for the moment after you write down an idea, when you need to decide what to do with it.</p>
          <p>It brings the note, the plan, and the finished task together. The code is on GitHub if you’re curious how it works or want to tell me what could be better.</p>
          <div className="developer-links">
            <a className="button primary" href="https://github.com/MohitWOGX">GitHub profile <ArrowUpRight size={16} /></a>
            <a className="button" href="https://github.com/MohitWOGX/MetaNotes">View source <ArrowUpRight size={16} /></a>
          </div>
        </div>
        <figure className="developer-print" data-enter>
          <Image src="/today-note-to-task.webp" alt="Three illustrated paper notes showing an idea becoming a checklist" fill unoptimized sizes="(max-width: 760px) 92vw, 48vw" />
        </figure>
      </main>
      <footer className="developer-footer developer-wrap">
        <Link href="/welcome"><ArrowLeft size={16} /> Back to MetaNotes</Link>
        <Link href="/demo">Try the demo <ArrowUpRight size={16} /></Link>
      </footer>
    </div>
  );
}
