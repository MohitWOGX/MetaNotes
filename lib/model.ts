import { z } from "zod";

export const kinds = [
  "task",
  "activity",
  "note",
  "reflection",
  "goal",
  "roadmap",
  "habit",
  "focus",
  "folder",
  "chat",
  "category",
  "notification",
  "settings",
] as const;
export const kindSchema = z.enum(kinds);
export type Kind = z.infer<typeof kindSchema>;
const day = z.iso.date();
const text = z.string().max(24_000);
const id = z.uuid();
export const milestoneSchema = z.object({
  id,
  title: z.string().trim().min(1).max(200),
  phase: z.string().max(100).default("Milestones"),
  description: z.string().max(4000).default(""),
  date: day.nullable().default(null),
  minutes: z.number().int().min(0).max(100000).default(0),
  completedAt: z.iso.datetime().nullable().default(null),
  optional: z.boolean().default(false),
  checklist: z
    .array(z.object({ id, title: z.string().max(200), done: z.boolean() }))
    .max(50)
    .default([]),
});
export const whiteboardSchema = z.object({
  notes: z.array(z.object({
    id,
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    text: z.string().max(1000),
    x: z.number().int().min(0).max(2600).optional(),
    y: z.number().int().min(0).max(1640).optional(),
    kind: z.enum(["text", "rectangle", "ellipse"]).optional(),
  })).max(120),
  strokes: z.array(z.object({
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    points: z.array(z.tuple([z.number().int().min(0).max(2800), z.number().int().min(0).max(1800)])).min(1).max(280),
    width: z.number().min(1).max(20).optional(),
    arrow: z.boolean().optional(),
  })).max(160),
});
export const recordSchema = z
  .object({
    id,
    kind: kindSchema,
    title: z.string().trim().min(1).max(200),
    description: text.default(""),
    date: day.nullable().default(null),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .nullable()
      .default(null),
    minutes: z.number().int().min(0).max(1440).default(0),
    category: z.string().max(60).default(""),
    tags: z.array(z.string().max(60)).max(30).default([]),
    status: z
      .enum(["active", "done", "archived", "trash", "paused"])
      .default("active"),
    priority: z.enum(["Low", "Medium", "High"]).default("Medium"),
    goalId: id.nullable().default(null),
    roadmapId: id.nullable().default(null),
    milestoneId: id.nullable().default(null),
    folderId: id.nullable().default(null),
    sourceId: id.nullable().default(null),
    position: z.number().int().min(0).default(0),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
    rev: z.number().int().min(0).default(0),
    data: z
      .object({
        document: z.unknown().optional(),
        resourceUrl: z.url({ protocol: /^https?$/ }).max(2048).optional(),
        whiteboard: whiteboardSchema.optional(),
        pinned: z.boolean().optional(),
        favorite: z.boolean().optional(),
        mood: z.string().max(30).optional(),
        milestones: z.array(milestoneSchema).max(200).optional(),
        target: z.number().positive().max(1000000).optional(),
        current: z.number().nonnegative().max(1000000).optional(),
        metric: z.enum(["Manual", "Tasks", "Minutes", "Milestones"]).optional(),
        startedAt: z.iso.datetime().optional(),
        endedAt: z.iso.datetime().optional(),
        logs: z.array(day).max(4000).optional(),
        frequency: z.array(z.number().int().min(0).max(6)).max(7).optional(),
        theme: z.enum(["dark", "light", "system"]).optional(),
        accent: z.enum(["Violet", "Blue", "Mint"]).optional(),
        density: z.enum(["Comfortable", "Compact"]).optional(),
        reduceMotion: z.boolean().optional(),
        timezone: z.string().max(80).optional(),
        targetMinutes: z.number().int().min(1).max(1440).optional(),
        focusMinutes: z.number().int().min(1).max(180).optional(),
        interests: z.string().max(500).optional(),
        context: z.boolean().optional(),
        onboarded: z.boolean().optional(),
        reminder: z.boolean().optional(),
        quietStart: z.number().int().min(0).max(23).optional(),
        quietEnd: z.number().int().min(0).max(23).optional(),
        color: z
          .string()
          .regex(/^#[0-9a-fA-F]{6}$/)
          .optional(),
        messages: z
          .array(
            z.object({ role: z.enum(["user", "assistant"]), content: text }),
          )
          .max(100)
          .optional(),
        files: z
          .array(
            z.object({ path: z.string().max(500), name: z.string().max(200) }),
          )
          .max(20)
          .optional(),
      })
      .default({}),
  })
  .superRefine((entry, ctx) => {
    if (JSON.stringify(entry.data).length > 240000)
      ctx.addIssue({
        code: "custom",
        message: "This record exceeds the storage limit",
        path: ["data"],
      });
    if (entry.data.timezone) {
      try {
        new Intl.DateTimeFormat("en", { timeZone: entry.data.timezone });
      } catch {
        ctx.addIssue({
          code: "custom",
          message: "Enter a valid IANA time zone",
          path: ["data", "timezone"],
        });
      }
    }
  });
export type Entry = z.infer<typeof recordSchema>;
export type Milestone = z.infer<typeof milestoneSchema>;
export type Draft = Partial<Entry> & Pick<Entry, "kind">;
export function makeEntry(
  kind: Kind,
  title: string,
  fields: Partial<Entry> = {},
): Entry {
  const now = new Date().toISOString();
  return recordSchema.parse({
    id: crypto.randomUUID(),
    kind,
    title,
    createdAt: now,
    updatedAt: now,
    ...fields,
  });
}
export function localDay(date = new Date(), timeZone?: string) {
  const formatted = new Intl.DateTimeFormat("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  return formatted;
}
export const atDay = (key: string) => new Date(key + "T12:00:00");
export function shiftDay(key: string, delta: number) {
  const date = atDay(key);
  date.setDate(date.getDate() + delta);
  return localDay(date);
}
export const displayDay = (
  key: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) => atDay(key).toLocaleDateString("en-US", options);
export const duration = (n: number) =>
  [
    n >= 60 ? Math.floor(n / 60) + "h" : "",
    n % 60 || n < 60 ? (n % 60) + "m" : "",
  ]
    .filter(Boolean)
    .join(" ");
export const active = (e: Entry) =>
  e.status === "active" || e.status === "done";
export const forKind = (all: Entry[], kind: Kind) =>
  all.filter((e) => e.kind === kind && active(e));
export const onDay = (entries: Entry[], day: string) =>
  entries.filter((e) => e.date === day && active(e));
export const roadmapProgress = (roadmap: Entry) => {
  const steps = (roadmap.data.milestones ?? []).filter((m) => !m.optional);
  return steps.length
    ? Math.round(
        (100 * steps.filter((m) => m.completedAt).length) / steps.length,
      )
    : 0;
};
export function recordedMinutes(entries: Entry[]) {
  const days = new Map<string, Array<[number, number]>>();
  let total = 0;
  for (const item of entries) {
    if (item.kind !== "activity" || item.status !== "done" || !item.date)
      continue;
    if (!item.time) {
      total += item.minutes;
      continue;
    }
    const [h, m] = item.time.split(":").map(Number);
    const start = h * 60 + m;
    const today = days.get(item.date) ?? [];
    today.push([start, Math.min(start + item.minutes, 1440)]);
    days.set(item.date, today);
    if (start + item.minutes > 1440) {
      const tomorrow = shiftDay(item.date, 1);
      days.set(tomorrow, [
        ...(days.get(tomorrow) ?? []),
        [0, start + item.minutes - 1440],
      ]);
    }
  }
  for (const intervals of days.values()) {
    let end = 0;
    for (const [start, nextEnd] of intervals.sort((a, b) => a[0] - b[0])) {
      total += Math.max(0, nextEnd - Math.max(start, end));
      end = Math.max(end, nextEnd);
    }
  }
  return total;
}
export function streak(dates: string[], today: string) {
  const days = new Set(dates);
  let day = days.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (days.has(day)) {
    count++;
    day = shiftDay(day, -1);
  }
  return count;
}
export function goalProgress(goal: Entry, entries: Entry[]) {
  const linked = entries.filter((e) => e.goalId === goal.id && active(e));
  const target = goal.data.target ?? 100;
  const metric = goal.data.metric ?? "Manual";
  const current =
    metric === "Minutes"
      ? recordedMinutes(linked)
      : metric === "Tasks"
        ? linked.filter((e) => e.kind === "task" && e.status === "done").length
        : metric === "Milestones"
          ? entries
              .filter(
                (e) =>
                  e.kind === "roadmap" &&
                  e.goalId === goal.id &&
                  e.status !== "trash",
              )
              .flatMap((e) => e.data.milestones ?? [])
              .filter((m) => m.completedAt).length
          : (goal.data.current ?? 0);
  return {
    current,
    target,
    metric,
    percentage: Math.min(100, Math.round((current / target) * 100)),
  };
}
export const categories = [
  "Work",
  "Learning",
  "Personal",
  "Development",
  "Fitness",
  "Research",
  "Reading",
  "Projects",
];
export const aiRoadmap = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(4000),
  milestones: z
    .array(
      z.object({
        title: z.string().min(1).max(200),
        phase: z.string().max(100),
        description: z.string().max(4000),
        minutes: z.number().int().min(0).max(100000),
        date: day.nullable(),
        optional: z.boolean(),
        tasks: z.array(z.string().max(200)).max(20),
      }),
    )
    .min(1)
    .max(24),
});

export const aiStudyPlan = z.object({
  tasks: z.array(z.object({
    title: z.string().trim().min(1).max(200),
    minutes: z.number().int().min(0).max(1440),
    date: day.nullable(),
    description: z.string().max(1000),
  })).min(1).max(8),
});

export function roadmapFromAI(plan: z.infer<typeof aiRoadmap>): Entry {
  return makeEntry("roadmap", plan.title, {
    description: plan.description,
    data: {
      milestones: plan.milestones.map(({ tasks, ...step }) => ({
        ...step,
        id: crypto.randomUUID(),
        completedAt: null,
        checklist: tasks.map((title) => ({ id: crypto.randomUUID(), title, done: false })),
      })),
    },
  });
}
