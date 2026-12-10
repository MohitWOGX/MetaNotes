type Resource = { label: string; href: string; videoId?: string; channel?: string };

const guides = [
  { topic: /\breact\b/i, label: "React Quick Start", href: "https://react.dev/learn" },
  { topic: /\bmongodb\b/i, label: "MongoDB Manual", href: "https://www.mongodb.com/docs/manual/" },
  { topic: /\bexpress(?:\.js|js)?\b/i, label: "Express Getting Started", href: "https://expressjs.com/en/starter/installing.html" },
  { topic: /\bnode(?:\.js|js)?\b/i, label: "Introduction to Node.js", href: "https://nodejs.org/en/learn/getting-started/introduction-to-nodejs" },
  { topic: /\b(?:html|css|javascript|web fundamentals)\b/i, label: "MDN Learn Web Development", href: "https://developer.mozilla.org/en-US/docs/Learn_web_development" },
];

const videos = [
  { topic: /\bmern\b/i, label: "Build and deploy a MERN notes app", videoId: "F9gB5b4jgOI" },
  { topic: /\breact\b/i, label: "Learn React with practice projects", videoId: "x4rFhThSX04" },
  { topic: /\b(?:node(?:\.js|js)?|express(?:\.js|js)?|mongodb|crud|design the api)\b/i, label: "Build a CRUD API with Node, Express and MongoDB", videoId: "_7UQPve99r4" },
  { topic: /\b(?:html|css|web fundamentals)\b/i, label: "Learn HTML and CSS by building a page", videoId: "G3e-cpL7ofc", channel: "SuperSimpleDev" },
  { topic: /\bpython\b/i, label: "Python for beginners", videoId: "eWRfhZUzrAc" },
  { topic: /\bjavascript\b/i, label: "JavaScript for beginners", videoId: "PkZNo7MFNFg" },
  { topic: /\bc\+\+(?=\W|$)/i, label: "C++ from beginner to advanced", videoId: "8jLOx1hD3_o" },
];

export function roadmapResources(roadmapTitle: string, milestoneTitle: string): Resource[] {
  const topic = milestoneTitle.trim();
  const context = roadmapTitle.trim();
  const query = new URLSearchParams({ search_query: `${topic} ${context} free tutorial` });
  const isMernProject = /\bmern\b/i.test(topic) ||
    (/\bmern\b/i.test(context) && /\b(?:project|capstone|deploy\w*)\b/i.test(topic));
  const video = videos.find(({ topic: pattern }) => pattern.test(isMernProject ? "MERN" : topic));
  const resources: Resource[] = guides
    .filter(({ topic: pattern }) => pattern.test(topic))
    .slice(0, 2);
  if (video) {
    resources.unshift({
      label: video.label,
      videoId: video.videoId,
      channel: video.channel ?? "freeCodeCamp.org",
      href: `https://www.youtube.com/watch?v=${video.videoId}`,
    });
  }
  resources.push({
    label: "Find free tutorials on YouTube",
    href: `https://www.youtube.com/results?${query}`,
  });
  return resources;
}
