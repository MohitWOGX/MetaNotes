const guides = [
  { topic: /\breact\b/i, label: "React Quick Start", href: "https://react.dev/learn" },
  { topic: /\bmongodb\b/i, label: "MongoDB Manual", href: "https://www.mongodb.com/docs/manual/" },
  { topic: /\bexpress(?:\.js|js)?\b/i, label: "Express Getting Started", href: "https://expressjs.com/en/starter/installing.html" },
  { topic: /\bnode(?:\.js|js)?\b/i, label: "Introduction to Node.js", href: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs" },
  { topic: /\b(?:html|css|javascript|web fundamentals)\b/i, label: "MDN Learn Web Development", href: "https://developer.mozilla.org/en-US/docs/Learn_web_development" },
];

export function roadmapResources(roadmapTitle: string, milestoneTitle: string) {
  const topic = milestoneTitle.trim();
  const context = roadmapTitle.trim();
  const query = new URLSearchParams({ search_query: `${topic} ${context} free tutorial` });
  const isMernProject = /\bmern\b/i.test(topic) ||
    (/\bmern\b/i.test(context) && /\b(?:project|capstone|deploy\w*)\b/i.test(topic));
  const videos = isMernProject
    ? [{ label: "Watch the freeCodeCamp MERN project course", href: "https://www.youtube.com/watch?v=F9gB5b4jgOI" }]
    : [];

  return [
    ...videos,
    ...guides.filter(({ topic: pattern }) => pattern.test(topic)).slice(0, 2),
    { label: "Find free tutorials on YouTube", href: `https://www.youtube.com/results?${query}` },
  ];
}
