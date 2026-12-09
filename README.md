# MetaNotes

![MetaNotes logo, illustrated notebook art, and the light-mode Today planner](docs/media/metanotes-cover.webp)

**Write it down. Follow it through.**

MetaNotes is a personal workspace for keeping notes, planning your day, and tracking what you finish. Capture a rough idea, turn it into a task, then pick up where you left off when you come back.

[Run the demo](#run-it-locally) · [Explore the workspace](#inside-the-workspace) · [Set up Supabase and Gemini](docs/setup.md)

## Inside the workspace

| Notes | Whiteboards |
| --- | --- |
| ![Rich-text notes editor with a design systems notebook open](docs/media/notes.webp) | ![Whiteboard with a grid and four colored sticky notes](docs/media/whiteboard.webp) |
| Draft and organize notes in a rich-text editor. Turn an idea into a task when it’s ready to act on. | Sketch, connect ideas, and organize colored stickies. Switch between boards and return to saved work. |

| Learning roadmaps | Your day at a glance |
| --- | --- |
| ![A full-stack learning roadmap with milestones and progress](docs/media/roadmaps.webp) | ![Today planner in dark mode showing tasks, the weekly calendar, and roadmap progress](docs/media/dark-workspace.webp) |
| Set milestones, track progress, and find free guides or YouTube tutorials tied to each step. | Plan tasks, see upcoming work on the calendar, run a focus timer, and review logged activity and insights. |

With Gemini configured, **MetaNotes AI** can help you make a study plan or build a learning roadmap. It can use your workspace goals and progress when you enable that context in Settings.

## Run it locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open [the interactive demo](http://127.0.0.1:3000/demo). The demo uses fictional records and saves changes in the current browser. It runs without API keys. Open [/welcome](http://127.0.0.1:3000/welcome) to see the public site.

For a signed-in workspace, follow the [setup and deployment guide](docs/setup.md) to apply the database migrations, configure authentication and storage, and enable Gemini. The guide also covers the branded verification email and production SMTP setup.

## How it’s built

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-17382F?style=flat-square&logo=supabase&logoColor=3FCF8E)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791?style=flat-square&logo=postgresql&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Gemini-314EB0?style=flat-square&logo=googlegemini&logoColor=white)
![Tiptap](https://img.shields.io/badge/Tiptap-231F20?style=flat-square&logo=tiptap&logoColor=white)

| Layer | Tools |
| --- | --- |
| Application | Next.js App Router, React, TypeScript |
| Cloud | Supabase Auth, PostgreSQL with row-level security, and private Supabase Storage |
| Editing | Tiptap for rich-text notes and a React/SVG whiteboard |
| AI | Vercel AI SDK with Gemini and configurable providers |
| Design | Self-hosted Fraunces, Newsreader, and Manrope. Light and dark themes with reduced-motion support |
| Verification | ESLint, TypeScript, Playwright, and PostgreSQL integration tests |

The [setup guide](docs/setup.md#architecture-and-security) documents ownership rules, revision-checked writes, private attachments, and AI quotas. The theme transition is adapted from [Codemure’s Ink Bleed](https://github.com/codemure-official/ink-bleed-theme-changer). Screenshots use only the demo workspace.

## Verify changes

```sh
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```
