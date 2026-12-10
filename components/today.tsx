"use client";
import {
  CalendarDays,
  CheckCheck,
  Clock3,
  Flame,
  ArrowUpRight,
  Plus,
  Route,
  NotebookPen,
  Activity,
  ListChecks,
  Sparkles,
} from "lucide-react";
import {
  displayDay,
  duration,
  onDay,
  recordedMinutes,
  roadmapProgress,
  streak,
  forKind,
  type Entry,
  type Draft,
} from "@/lib/model";
import { Empty, PanelHead, Progress, TaskRow, Timeline, Week } from "./ui";

export default function Today({
  entries,
  today,
  date,
  name,
  select,
  create,
  edit,
  toggle,
  reorder,
  open,
  focus,
  context,
}: {
  entries: Entry[];
  today: string;
  date: string;
  name: string;
  select: (date: string) => void;
  create: (draft: Draft) => void;
  edit: (entry: Entry) => void;
  toggle: (entry: Entry) => void;
  reorder: (source: string, target: Entry) => void;
  open: (page: string, id?: string) => void;
  focus: () => void;
  context: boolean;
}) {
  const day = onDay(entries, date);
  const tasks = day
    .filter((e) => e.kind === "task")
    .sort(
      (a, b) =>
        a.position - b.position || a.createdAt.localeCompare(b.createdAt),
    );
  const notes = forKind(entries, "note").filter((entry) => entry.status === "active" && !entry.data.whiteboard);
  const sources = new Map(notes.map((note) => [note.id, note]));
  const recent = notes.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  const nextTask = tasks.find((task) => task.status === "active");
  const logged = day
    .filter((e) => e.kind === "activity")
    .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""));
  const count = tasks.filter((e) => e.status === "done").length;
  const roadmap = forKind(entries, "roadmap")[0];
  const nextMilestone = roadmap?.status === "active"
    ? roadmap.data.milestones?.find((step) => !step.completedAt && !step.optional)
    : undefined;
  const reflection = day.find((e) => e.kind === "reflection");
  const minutes = recordedMinutes(logged);
  const current = streak(
    forKind(entries, "activity")
      .filter((e) => e.status === "done")
      .flatMap((e) => (e.date ? [e.date] : [])),
    today,
  );
  const stats = [
    {
      title: "Tasks completed",
      value: String(count),
      suffix: " / " + tasks.length,
      detail: "In your daily plan",
      icon: CheckCheck,
      color: "lavender",
    },
    {
      title: "Time recorded",
      value: duration(minutes),
      detail:
        "Across " +
        logged.filter((e) => e.status === "done").length +
        " activities",
      icon: Clock3,
      color: "blue",
    },
    {
      title: "Current streak",
      value: String(current),
      suffix: current === 1 ? " day" : " days",
      detail: "Days with recorded work",
      icon: Flame,
      color: "orange",
    },
    {
      title: "Roadmap progress",
      value: roadmap ? roadmapProgress(roadmap) + "%" : "—",
      detail: roadmap?.title ?? "Create your first roadmap",
      icon: Route,
      color: "green",
    },
  ];
  return (
    <div className="today-page">
      <section className="greeting">
        <div className="greeting-content">
          <span className="hero-date">
            <CalendarDays size={15} />
            {displayDay(date, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          <h1>
            {date === today ? (name ? `${name}’s planner` : "Today’s planner") : "Daily planner"}
          </h1>
          <p>{tasks.length ? `${tasks.length - count} of ${tasks.length} tasks left on your list.` : "Your task list is clear."}</p>
          <div className="inline">
            <button
              className="button primary"
              onClick={() => create({ kind: "activity", date })}
            >
              <Plus size={17} /> Log activity
            </button>
            <button className="button hero-button" onClick={focus}>
              <Clock3 size={16} /> Start focus
            </button>
          </div>
        </div>
        <div className="desk-print" aria-hidden="true" />
      </section>
      {date === today && (nextTask || nextMilestone || recent.length > 0) && (
        <section className="panel resume-panel">
          <PanelHead icon={<NotebookPen size={18} />} title="Resume work" />
          <div className="resume-items">
            {nextTask && (
              <button type="button" className="item-button" onClick={() => edit(nextTask)}>
                <ListChecks size={16} /> <span>Next task: {nextTask.title}</span>
              </button>
            )}
            {roadmap && nextMilestone && (
              <button type="button" className="item-button" onClick={() => open("Roadmaps", roadmap.id)}>
                <Route size={16} /> <span>Continue learning: {nextMilestone.title}</span>
              </button>
            )}
            {recent.map((note) => (
              <button type="button" className="item-button" key={note.id} onClick={() => open("Notes", note.id)}>
                <NotebookPen size={16} /> <span>{note.title}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <div className={"today-columns " + (!context ? "single" : "")}>
        <div className="stack">
          <section className="panel plan-panel">
            <PanelHead
              icon={<ListChecks size={18} />}
              title={date === today ? "Today’s plan" : "Daily plan"}
            />
            {tasks.length > 0 && <div className="plan-summary">
              <span>
                {count} of {tasks.length} complete
              </span>
              <Progress
                value={tasks.length ? (100 * count) / tasks.length : 0}
                label="Daily task progress"
              />
            </div>}
            <div className="task-list">
              {tasks.length ? (
                tasks.map((entry) => {
                  const note = sources.get(entry.sourceId ?? "");
                  return (
                    <TaskRow
                      key={entry.id}
                      entry={entry}
                      toggle={() => toggle(entry)}
                      open={() => edit(entry)}
                      source={note ? { title: note.title, open: () => open("Notes", note.id) } : undefined}
                      draggable
                      drop={(id) => reorder(id, entry)}
                    />
                  );
                })
              ) : (
                <p className="plan-prompt">What is first on your list?</p>
              )}
            </div>
            <button
              className="add-row"
              onClick={() => create({ kind: "task", date })}
            >
              <Plus size={17} /> Add task
            </button>
          </section>
      <div className="stats">
        {stats.map(({ title, value, suffix, detail, icon: Icon, color }) => (
          <div className="panel stat" key={title}>
            <div className="stat-label">
              <span className={"stat-icon " + color}>
                <Icon size={17} />
              </span>
              {title}
            </div>
            <div className="stat-value">
              {value}
              {suffix && <span>{suffix}</span>}
            </div>
            <div className="stat-detail">{detail}</div>
          </div>
        ))}
      </div>
          <section className="panel">
            <PanelHead
              icon={<Activity size={18} />}
              title="Activity timeline"
              action="View all"
              onClick={() => open("Activity")}
            />
            <Timeline entries={logged} open={edit} />
            {!logged.length && (
              <button
                className="add-row"
                onClick={() => create({ kind: "activity", date })}
              >
                <Plus size={17} /> Log activity
              </button>
            )}
          </section>
        </div>
        {context && (
          <aside className="stack context-col">
            <Week
              today={today}
              selected={date}
              change={select}
              entries={entries}
            />
            <section className="panel active-roadmap">
              <PanelHead
                icon={<Route size={17} />}
                title="Active roadmap"
                action="View all"
                onClick={() => open("Roadmaps")}
              />
              {roadmap ? (
                <>
                  <button
                    className="roadmap-link"
                    onClick={() => open("Roadmaps", roadmap.id)}
                  >
                    <span className="roadmap-emblem">
                      <Route size={20} />
                    </span>
                    <span>
                      <strong>{roadmap.title}</strong>
                      <small>
                        {
                          (roadmap.data.milestones ?? []).filter(
                            (m) => m.completedAt,
                          ).length
                        }{" "}
                        of {roadmap.data.milestones?.length ?? 0} milestones
                      </small>
                    </span>
                    <ArrowUpRight size={15} />
                  </button>
                  <div className="progress-label">
                    <Progress
                      value={roadmapProgress(roadmap)}
                      label={roadmap.title}
                    />
                    <span>{roadmapProgress(roadmap)}%</span>
                  </div>
                </>
              ) : (
                <Empty action="New roadmap" onClick={() => open("Roadmaps")}>
                  No active roadmap.
                </Empty>
              )}
            </section>
            <section className="panel reflection">
              <PanelHead
                icon={<NotebookPen size={17} />}
                title="Daily reflection"
              />
              <div className="reflection-body">
                <p>
                  {reflection?.description ||
                    "What went well today? Take a moment to write it down."}
                </p>
                <button
                  className="button small"
                  onClick={() =>
                    reflection
                      ? edit(reflection)
                      : create({ kind: "reflection", date })
                  }
                >
                  <Sparkles size={15} />
                  {reflection ? "Edit reflection" : "Write a reflection"}
                </button>
              </div>
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}
