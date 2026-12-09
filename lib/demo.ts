import { makeEntry, shiftDay, type Entry } from "./model";

export function demoEntries(today: string): Entry[] {
  const goal = makeEntry("goal", "Build a consistent study habit", {
    category: "Learning",
    data: { metric: "Minutes", target: 1200 },
  });
  const roadmap = makeEntry("roadmap", "Full-stack development", {
    description: "Build and ship a production-ready web application.",
    category: "Development",
    goalId: goal.id,
    date: shiftDay(today, 30),
    data: {
      milestones: [
        {
          id: crypto.randomUUID(),
          title: "Web fundamentals",
          phase: "Foundations",
          description:
            "Build a responsive site using semantic HTML, modern CSS and JavaScript.",
          minutes: 180,
          date: shiftDay(today, -2),
          completedAt: new Date().toISOString(),
          optional: false,
          checklist: [],
        },
        {
          id: crypto.randomUUID(),
          title: "React essentials",
          phase: "Frontend",
          description:
            "Build a component library and practice state management.",
          minutes: 240,
          date: shiftDay(today, 7),
          completedAt: null,
          optional: false,
          checklist: [],
        },
        {
          id: crypto.randomUUID(),
          title: "Design the API",
          phase: "Backend",
          description: "Model application data and define the API contract.",
          minutes: 180,
          date: shiftDay(today, 14),
          completedAt: null,
          optional: false,
          checklist: [],
        },
        {
          id: crypto.randomUUID(),
          title: "Ship the project",
          phase: "Launch",
          description: "Test and deploy the application.",
          minutes: 240,
          date: shiftDay(today, 30),
          completedAt: null,
          optional: false,
          checklist: [],
        },
      ],
    },
  });
  const definitions: [
    string,
    string,
    number,
    Entry["priority"],
    Entry["status"],
  ][] = [
    ["Review weekly priorities", "Work", 15, "Medium", "done"],
    ["Read chapter 4 of Design Systems", "Learning", 30, "Low", "done"],
    ["Finish workspace wireframes", "Work", 45, "High", "active"],
    ["Practice three TypeScript exercises", "Learning", 30, "Medium", "active"],
    ["Go for an evening walk", "Personal", 20, "Low", "active"],
  ];
  const tasks = definitions.map(
    ([title, category, minutes, priority, status], position) =>
      makeEntry("task", title, {
        date: today,
        category,
        minutes: Number(minutes),
        position,
        priority: priority as Entry["priority"],
        status: status as Entry["status"],
      }),
  );
  const activity = [
    makeEntry("activity", "Design system exploration", {
      date: today,
      time: "09:00",
      minutes: 45,
      category: "Work",
      status: "done",
      description: "Audited component spacing and typography.",
    }),
    makeEntry("activity", "Read about component patterns", {
      date: today,
      time: "10:30",
      minutes: 30,
      category: "Learning",
      status: "done",
      goalId: goal.id,
    }),
    makeEntry("activity", "Morning planning", {
      date: today,
      time: "08:15",
      minutes: 15,
      category: "Personal",
      status: "done",
    }),
  ];
  for (const [offset, minutes] of [
    [1, 65],
    [2, 100],
    [3, 45],
    [4, 90],
    [6, 50],
    [8, 35],
    [9, 70],
    [12, 40],
    [17, 30],
    [24, 60],
  ]) {
    activity.push(
      makeEntry("activity", "Development practice", {
        date: shiftDay(today, -offset),
        minutes,
        status: "done",
        category: "Development",
        goalId: goal.id,
      }),
    );
  }
  return [
    ...tasks,
    ...activity,
    goal,
    roadmap,
    makeEntry("note", "Design system notes", {
      date: today,
      description:
        "Start with typography, spacing, and a small set of reusable components.",
      data: { pinned: true },
    }),
    makeEntry("habit", "Read every day", {
      data: { logs: [shiftDay(today, -1)], frequency: [0, 1, 2, 3, 4, 5, 6] },
    }),
  ];
}
