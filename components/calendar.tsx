"use client";
import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  active,
  atDay,
  categories,
  displayDay,
  duration,
  localDay,
  recordedMinutes,
  shiftDay,
  type Draft,
  type Entry,
} from "@/lib/model";
import { Empty, IconButton, PanelHead } from "./ui";
export type CalendarItem = {
  id: string;
  date: string;
  title: string;
  kind: string;
  entry: Entry;
};
export function calendarItems(entries: Entry[], timeZone?: string) {
  const items: CalendarItem[] = [];
  for (const entry of entries.filter(
    (e) => active(e) || (e.kind === "roadmap" && e.status === "paused"),
  )) {
    if (
      entry.date &&
      [
        "task",
        "activity",
        "note",
        "reflection",
        "goal",
        "focus",
        "roadmap",
      ].includes(entry.kind)
    )
      items.push({
        id: entry.id,
        date: entry.date,
        title: entry.title,
        kind: entry.kind,
        entry,
      });
    if (entry.kind === "roadmap")
      for (const m of entry.data.milestones ?? []) {
        if (m.date)
          items.push({
            id: m.id,
            date: m.date,
            title: m.title,
            kind: "milestone",
            entry,
          });
        if (m.completedAt) {
          const completedDay = localDay(new Date(m.completedAt), timeZone);
          if (completedDay !== m.date)
            items.push({
              id: m.id + "-complete",
              date: completedDay,
              title: "Completed · " + m.title,
              kind: "milestone",
              entry,
            });
        }
      }
    if (entry.kind === "habit")
      for (const date of entry.data.logs ?? [])
        items.push({
          id: entry.id + date,
          date,
          title: entry.title,
          kind: "habit",
          entry,
        });
  }
  return items;
}
export function Heatmap({
  entries,
  today,
  select,
}: {
  entries: Entry[];
  today: string;
  select: (date: string) => void;
}) {
  const [metric, setMetric] = useState("activity");
  const first = shiftDay(today, -363);
  const values = new Map<string, number>();
  for (const e of entries)
    if (
      e.date &&
      e.status === "done" &&
      (metric === "task" ? e.kind === "task" : e.kind === "activity")
    )
      values.set(
        e.date,
        (values.get(e.date) ?? 0) + (metric === "minutes" ? e.minutes : 1),
      );
  return (
    <section className="panel heat-panel">
      <div className="panel-head">
        <h2>Activity heatmap</h2>
        <select
          aria-label="Heatmap metric"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
        >
          <option value="activity">Activities</option>
          <option value="task">Completed tasks</option>
          <option value="minutes">Minutes</option>
        </select>
      </div>
      <div className="heat-scroll">
        <div className="heatmap">
          {Array.from({ length: 364 }, (_, i) => shiftDay(first, i)).map(
            (date) => {
              const value = values.get(date) ?? 0;
              const level = Math.min(
                4,
                Math.ceil(value / (metric === "minutes" ? 30 : 1)),
              );
              return (
                <button
                  key={date}
                  className={"level-" + level}
                  title={
                    displayDay(date, { dateStyle: "long" }) + " · " + value
                  }
                  aria-label={
                    displayDay(date, { dateStyle: "full" }) +
                    ", " +
                    value +
                    " " +
                    metric
                  }
                  onClick={() => select(date)}
                />
              );
            },
          )}
        </div>
      </div>
      <div className="heat-legend">
        Less <i />
        <i className="level-1" />
        <i className="level-2" />
        <i className="level-3" />
        <i className="level-4" /> More
      </div>
    </section>
  );
}
export default function Calendar({
  entries,
  today,
  date,
  select,
  create,
  edit,
  move,
  timeZone,
}: {
  entries: Entry[];
  today: string;
  date: string;
  select: (s: string) => void;
  create: (d: Draft) => void;
  edit: (e: Entry) => void;
  move: (id: string, date: string) => void;
  timeZone?: string;
}) {
  const [view, setView] = useState("Month"),
    [filter, setFilter] = useState("All categories"),
    [query, setQuery] = useState(""),
    [completed, setCompleted] = useState(true);
  const first = date.slice(0, 7) + "-01";
  const monthStart = shiftDay(first, -((atDay(first).getDay() + 6) % 7));
  const weekStart = shiftDay(date, -((atDay(date).getDay() + 6) % 7));
  const items = calendarItems(entries, timeZone).filter(
    (i) =>
      (filter === "All categories" || i.entry.category === filter) &&
      (!query || i.title.toLowerCase().includes(query.toLowerCase())) &&
      (completed || i.kind !== "task" || i.entry.status !== "done"),
  );
  const dayItems = items.filter((i) => i.date === date);
  const range =
    view === "Day"
      ? [date]
      : Array.from({ length: view === "Month" ? 42 : 7 }, (_, i) =>
          shiftDay(view === "Month" ? monthStart : weekStart, i),
        );
  function step(amount: number) {
    if (view === "Month" || view === "Agenda") {
      const next = atDay(first);
      next.setMonth(next.getMonth() + amount);
      select(localDay(next));
    } else select(shiftDay(date, view === "Day" ? amount : amount * 7));
  }
  const displayItem = (i: CalendarItem) => (
    <button
      key={i.id}
      className={"calendar-event event-" + i.kind}
      onClick={() => edit(i.entry)}
      draggable={i.kind === "task"}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", i.id)}
    >
      {i.title}
    </button>
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Calendar</h1>
          <p>Your plans and progress, day by day.</p>
        </div>
        <button
          className="button primary"
          onClick={() => create({ kind: "task", date })}
        >
          <Plus size={17} /> Add task
        </button>
      </div>
      <div className="calendar-toolbar">
        <div className="inline">
          <IconButton label="Previous period" onClick={() => step(-1)}>
            <ChevronLeft size={18} />
          </IconButton>
          <strong>
            {displayDay(date, { month: "long", year: "numeric" })}
          </strong>
          <IconButton label="Next period" onClick={() => step(1)}>
            <ChevronRight size={18} />
          </IconButton>
          <button className="button small" onClick={() => select(today)}>
            Today
          </button>
        </div>
        <div className="inline wrap">
          <input
            type="date"
            aria-label="Jump to date"
            value={date}
            onChange={(e) => e.target.value && select(e.target.value)}
          />
          <select
            aria-label="Calendar view"
            value={view}
            onChange={(e) => setView(e.target.value)}
          >
            {["Month", "Week", "Day", "Agenda", "Heatmap"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="filter-row">
        <input
          type="search"
          placeholder="Search calendar…"
          aria-label="Search calendar"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filter category"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option>All categories</option>
          {[
            ...new Set([
              ...categories,
              ...entries
                .filter((e) => e.kind === "category" && active(e))
                .map((e) => e.title),
            ]),
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className="check-label">
          <input
            type="checkbox"
            checked={completed}
            onChange={(e) => setCompleted(e.target.checked)}
          />{" "}
          Show completed tasks
        </label>
      </div>
      {view === "Heatmap" ? (
        <Heatmap
          entries={entries}
          today={today}
          select={(d) => {
            select(d);
            setView("Day");
          }}
        />
      ) : view === "Agenda" ? (
        <section className="panel agenda">
          {items
            .filter((i) => i.date.startsWith(date.slice(0, 7)))
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((i) => (
              <div key={i.id}>
                <span>{displayDay(i.date)}</span>
                {displayItem(i)}
              </div>
            ))}
          {!items.some((i) => i.date.startsWith(date.slice(0, 7))) && (
            <Empty>No records for this month.</Empty>
          )}
        </section>
      ) : (
        <div className="calendar-layout">
          <section
            className="panel calendar-grid"
            style={
              { "--columns": view === "Day" ? 1 : 7 } as React.CSSProperties
            }
          >
            {range.map((d, index) => (
              <div
                key={d}
                className={
                  (d === date ? "current " : "") +
                  (d.slice(0, 7) !== date.slice(0, 7) && view === "Month"
                    ? "other"
                    : "")
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  move(e.dataTransfer.getData("text/plain"), d);
                }}
              >
                <button
                  className="day-button"
                  onClick={() => select(d)}
                  aria-label={displayDay(d, { dateStyle: "full" })}
                >
                  {index < 7 && view !== "Day" && (
                    <small>{displayDay(d, { weekday: "short" })}</small>
                  )}
                  <span>{Number(d.slice(-2))}</span>
                  {d === today && <i />}
                </button>
                <div className="calendar-events">
                  {items
                    .filter((i) => i.date === d)
                    .slice(0, view === "Day" ? 100 : 3)
                    .map(displayItem)}
                </div>
              </div>
            ))}
          </section>
          <section className="panel calendar-detail">
            <PanelHead
              title={displayDay(date, {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
              icon={<CalendarDays size={17} />}
            />
            <div className="detail-content">
              <p className="muted">
                {duration(recordedMinutes(dayItems.map((i) => i.entry)))}{" "}
                recorded
              </p>
              {dayItems.length ? (
                dayItems.map(displayItem)
              ) : (
                <Empty>Nothing scheduled.</Empty>
              )}
              <button
                className="button small"
                onClick={() => create({ kind: "activity", date })}
              >
                <Plus size={15} /> Log activity
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
