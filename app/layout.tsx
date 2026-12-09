import type { Metadata } from "next";
import "@fontsource-variable/manrope";
import "@fontsource-variable/newsreader/opsz.css";
import "./globals.css";
import "./editorial.css";
export const metadata: Metadata = {
  title: "MetaNotes — Make every day count.",
  description:
    "Plan your goals, capture your thoughts, and see how far you’ve come.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: 'try{var t=localStorage.getItem("metanotes-theme");if(t==="light"||t==="dark"||t==="system")document.documentElement.dataset.theme=t}catch{}' }} /></head>
      <body>{children}</body>
    </html>
  );
}
