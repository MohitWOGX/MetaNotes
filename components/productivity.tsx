"use client";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Activity as ActivityIcon,
  CirclePause,
  CirclePlay,
  Clock3,
  Flag,
  Plus,
  Sparkles,
  Trophy,
} from "lucide-react";
import {
  active,
  aiRoadmap,
  aiStudyPlan,
  roadmapFromAI,
  atDay,
  categories,
  displayDay,
  duration,
  forKind,
  goalProgress,
  localDay,
  makeEntry,
  onDay,
  recordedMinutes,
  shiftDay,
  type Draft,
  type Entry,
} from "@/lib/model";
import { habitStreaks } from "@/lib/habits";
import { Heatmap } from "./calendar";
import {
  Category,
  Empty,
  Modal,
  PanelHead,
  post,
  Progress,
  Timeline,
} from "./ui";

type Base = {
  entries: Entry[];
  today: string;
  create: (d: Draft) => void;
  edit: (e: Entry) => void;
};
export function Activities({
  entries,
  today,
  create,
  edit,
  select,
}: { select: (date: string) => void } & Base) {
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState("All categories"),
    [view, setView] = useState("Grouped days"),
    [limit, setLimit] = useState(60);
  const activity = forKind(entries, "activity")
    .filter(
      (e) =>
        (category === "All categories" || e.category === category) &&
        [e.title, e.description, ...e.tags]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort(
      (a, b) =>
        (b.date ?? "").localeCompare(a.date ?? "") ||
        (a.time ?? "").localeCompare(b.time ?? ""),
    );
  const rows = activity.slice(0, limit);
  const week = activity.filter(
    (e) => e.date && e.date >= shiftDay(today, -6) && e.date <= today,
  );
  const days = [...new Set(rows.flatMap((e) => (e.date ? [e.date] : [])))];
  const totals = [...new Set(week.map((e) => e.category))]
    .map(
      (c) =>
        [
          c || "Uncategorized",
          recordedMinutes(week.filter((e) => e.category === c)),
        ] as const,
    )
    .sort((a, b) => b[1] - a[1]);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Activity</h1>
          <p>A record of the work you’ve done.</p>
        </div>
        <button
          className="button primary"
          onClick={() => create({ kind: "activity", date: today })}
        >
          <Plus size={17} /> Log activity
        </button>
      </div>
      <div className="filter-row">
        <input
          placeholder="Search activities…"
          aria-label="Search activities"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Activity category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option>All categories</option>
          {[
            ...new Set([
              ...categories,
              ...forKind(entries, "category").map((e) => e.title),
            ]),
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Activity view"
          value={view}
          onChange={(e) => setView(e.target.value)}
        >
          {["Grouped days", "Timeline", "Weekly report", "Heatmap"].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </div>
      <div className="stack">
        {view === "Heatmap" ? (
          <Heatmap entries={entries} today={today} select={select} />
        ) : view === "Weekly report" ? (
          <section className="panel">
            <PanelHead
              title="Last seven days"
              icon={<ActivityIcon size={18} />}
            />
            <div className="detail-content">
              <p>
                {week.filter((e) => e.status === "done").length} completed
                activities · {duration(recordedMinutes(week))} recorded ·{" "}
                {
                  new Set(
                    week.filter((e) => e.status === "done").map((e) => e.date),
                  ).size
                }{" "}
                active days
              </p>
              {totals.map(([c, m]) => (
                <div className="between summary-row" key={c}>
                  <span>{c}</span>
                  <span>{duration(m)}</span>
                </div>
              ))}
              <div className="between summary-row">
                <span>Goals advanced</span>
                <span>
                  {
                    new Set(
                      week
                        .filter((e) => e.goalId && e.status === "done")
                        .map((e) => e.goalId),
                    ).size
                  }
                </span>
              </div>
              {forKind(entries, "reflection")
                .filter(
                  (e) =>
                    e.date && e.date >= shiftDay(today, -6) && e.date <= today,
                )
                .map((e) => (
                  <button
                    key={e.id}
                    className="quiet-button"
                    onClick={() => edit(e)}
                  >
                    {displayDay(e.date!)} reflection
                  </button>
                ))}
            </div>
          </section>
        ) : view === "Timeline" ? (
          <section className="panel">
            <PanelHead title="Activity timeline" />
            <Timeline entries={rows} open={edit} />
          </section>
        ) : (
          days.map((date) => (
            <section key={date} className="panel">
              <PanelHead
                title={displayDay(date, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
              />
              <Timeline
                entries={rows.filter((e) => e.date === date)}
                open={edit}
              />
            </section>
          ))
        )}
        {!rows.length && ["Grouped days", "Timeline"].includes(view) && (
          <section className="panel">
            <Empty
              action="Log activity"
              onClick={() => create({ kind: "activity", date: today })}
            >
              No matching activity records.
            </Empty>
          </section>
        )}
        {activity.length > limit &&
          ["Grouped days", "Timeline"].includes(view) && (
            <button className="button" onClick={() => setLimit(limit + 60)}>
              Show more
            </button>
          )}
      </div>
    </>
  );
}
export function Goals({
  entries,
  today,
  create,
  edit,
  save,
}: Base & { save: (e: Entry, q?: boolean) => Promise<boolean> }) {
  const goals = forKind(entries, "goal"),
    habits = forKind(entries, "habit");
  const lastWeek = Array.from({ length: 7 }, (_, i) => shiftDay(today, i - 6));
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Goals</h1>
          <p>Measure what matters and build habits that last.</p>
        </div>
        <div className="inline wrap">
          <button className="button" onClick={() => create({ kind: "habit" })}>
            <Plus size={17} /> New habit
          </button>
          <button
            className="button primary"
            onClick={() => create({ kind: "goal" })}
          >
            <Plus size={17} /> New goal
          </button>
        </div>
      </div>
      <div className="goal-grid">
        {goals.map((goal) => {
          const progress = goalProgress(goal, entries);
          return (
            <section className="panel goal-card" key={goal.id}>
              <div className="between">
                <span className="stat-icon green">
                  {progress.percentage === 100 ? (
                    <Trophy size={18} />
                  ) : (
                    <Flag size={18} />
                  )}
                </span>
                <Category name={goal.category} />
              </div>
              <h2>
                <button className="text-button" onClick={() => edit(goal)}>
                  {goal.title}
                </button>
              </h2>
              <p className="muted">{goal.description}</p>
              <div className="progress-label">
                <Progress value={progress.percentage} label={goal.title} />
                <b>{progress.percentage}%</b>
              </div>
              <div className="between muted">
                <span>
                  {progress.current} / {progress.target} · {progress.metric}
                </span>
                <span>{goal.date ? displayDay(goal.date) : ""}</span>
              </div>
            </section>
          );
        })}
      </div>
      {!goals.length && (
        <section className="panel">
          <Empty action="New goal" onClick={() => create({ kind: "goal" })}>
            Set a goal you can measure.
          </Empty>
        </section>
      )}
      <section className="panel habits">
        <PanelHead
          title="Habits"
          action="Add habit"
          onClick={() => create({ kind: "habit" })}
        />
        {habits.length ? (
          <div className="habit-grid">
            <span />
            <div>
              {lastWeek.map((d) => (
                <small key={d}>{displayDay(d, { weekday: "short" })}</small>
              ))}
            </div>
            {habits.map((h) => {
              const logs = h.data.logs ?? [];
              const scheduled = h.data.frequency ?? [0, 1, 2, 3, 4, 5, 6];
              const streaks = habitStreaks(logs, scheduled, today);
              return (
                <div className="habit-row" key={h.id}>
                  <button className="text-button" onClick={() => edit(h)}>
                    {h.title}
                    <small>
                      {streaks.current} current · {streaks.longest} longest
                    </small>
                  </button>
                  <div>
                    {lastWeek.map((d) => (
                      <button
                        key={d}
                        className={
                          "check " + (logs.includes(d) ? "checked" : "")
                        }
                        disabled={!scheduled.includes(atDay(d).getDay())}
                        aria-label={h.title + " " + displayDay(d)}
                        aria-pressed={logs.includes(d)}
                        onClick={() =>
                          void save({
                            ...h,
                            data: {
                              ...h.data,
                              logs: logs.includes(d)
                                ? logs.filter((log) => log !== d)
                                : [...logs, d],
                            },
                          })
                        }
                      >
                        {logs.includes(d) ? "✓" : ""}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <Empty>Track a small action you want to repeat.</Empty>
        )}
      </section>
    </>
  );
}
export function Insights({
  entries,
  today,
  select,
  ask,
}: {
  entries: Entry[];
  today: string;
  select: (d: string) => void;
  ask: (prompt: string, context: string) => void;
}) {
  const [period, setPeriod] = useState(7);
  const first = shiftDay(today, -period + 1);
  const inRange = (d: string | null) => Boolean(d && d >= first && d <= today);
  const range = entries.filter((e) => inRange(e.date) && active(e));
  const tasks = range.filter((e) => e.kind === "task"),
    activities = range.filter(
      (e) => e.kind === "activity" && e.status === "done",
    );
  const complete = tasks.filter((e) => e.status === "done");
  const categoriesUsed = [...new Set(activities.map((e) => e.category))];
  const daily = Array.from({ length: period }, (_, i) => {
    const d = shiftDay(first, i);
    return { date: d, minutes: recordedMinutes(onDay(activities, d)) };
  });
  const max = Math.max(1, ...daily.map((d) => d.minutes));
  const focuses = range.filter(
    (e) => e.kind === "focus" && e.status === "done",
  );
  const metrics = [
    ["Recorded time", duration(recordedMinutes(activities))],
    [
      "Task completion",
      tasks.length
        ? Math.round((complete.length / tasks.length) * 100) + "%"
        : "—",
    ],
    ["Active days", String(new Set(activities.map((e) => e.date)).size)],
    ["Focus sessions", String(focuses.length)],
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Insights</h1>
          <p>See the patterns in how you spend your time.</p>
        </div>
        <div className="inline">
          <select
            aria-label="Insights date range"
            value={period}
            onChange={(e) => setPeriod(Number(e.target.value))}
          >
            <option value="7">Last 7 days</option>
            <option value="14">Last 14 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </select>
          <button
            className="button"
            disabled={!activities.length}
            onClick={() =>
              ask(
                "Summarize trends in these recorded metrics. Avoid extrapolating beyond the dates given.",
                JSON.stringify({ first, today, metrics, daily }),
              )
            }
          >
            <Sparkles size={16} /> AI insights
          </button>
        </div>
      </div>
      <div className="stats">
        {metrics.map(([title, value]) => (
          <div className="panel stat" key={title}>
            <div className="stat-label">{title}</div>
            <div className="stat-value">{value}</div>
          </div>
        ))}
      </div>
      <div className="stack">
        <section className="panel trend">
          <PanelHead title="Recorded time by day" />
          {activities.length ? (
            <div className="bars">
              {daily.map((d) => (
                <button
                  key={d.date}
                  onClick={() => select(d.date)}
                  title={displayDay(d.date) + " · " + duration(d.minutes)}
                  aria-label={displayDay(d.date) + " " + duration(d.minutes)}
                >
                  <span
                    style={{
                      height: Math.max(2, (d.minutes / max) * 100) + "%",
                    }}
                  />
                  {period <= 14 && (
                    <small>{displayDay(d.date, { day: "numeric" })}</small>
                  )}
                </button>
              ))}
            </div>
          ) : (
            <Empty>Record activities to see trends.</Empty>
          )}
        </section>
        <Heatmap entries={entries} today={today} select={select} />
        <section className="panel">
          <PanelHead title="Time by category" />
          <div className="detail-content">
            {categoriesUsed.map((c) => (
              <div className="between summary-row" key={c}>
                <span>{c || "Uncategorized"}</span>
                <b>
                  {duration(
                    recordedMinutes(activities.filter((e) => e.category === c)),
                  )}
                </b>
              </div>
            ))}
            {!categoriesUsed.length && (
              <Empty>No activity time in this period.</Empty>
            )}
          </div>
        </section>
        <section className="panel">
          <PanelHead title="Focus history" />
          <Timeline entries={focuses} open={(e) => select(e.date ?? today)} />
        </section>
        <details className="panel metric-details">
          <summary>How metrics are calculated</summary>
          <p>
            Recorded time merges overlapping, timed activity intervals.
            Activities without a start time contribute their full duration. Task
            completion is the share of active or completed planned tasks marked
            complete in the selected date range. Archived and trashed records
            are excluded.
          </p>
        </details>
      </div>
    </>
  );
}
type Timer = {
  id: string;
  started: number;
  remaining: number;
  end: number | null;
  length: number;
  category: string;
  taskId: string;
  notes: string;
  finished?: boolean;
};
export function Focus({
  close,
  scope,
  entries,
  today,
  timeZone,
  defaultMinutes,
  save,
  create,
}: {
  close: () => void;
  scope: string;
  entries: Entry[];
  today: string;
  timeZone?: string;
  defaultMinutes: number;
  save: (e: Entry, q?: boolean) => Promise<boolean>;
  create: (d: Draft) => void;
}) {
  const key = "metanotes.timer." + scope;
  const [timer, setTimer] = useState<Timer | null>(() => {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null");
    } catch {
      return null;
    }
  });
  const [now, setNow] = useState(() => Date.now()),
    [minutes, setMinutes] = useState(defaultMinutes),
    [mode, setMode] = useState("Focus"),
    [task, setTask] = useState(""),
    [notes, setNotes] = useState(""),
    [sound, setSound] = useState(false),
    [busy, setBusy] = useState(false);
  const alerted = useRef(false);
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    try {
      if (timer) localStorage.setItem(key, JSON.stringify(timer));
      else localStorage.removeItem(key);
    } catch {}
  }, [timer, key]);
  const seconds = timer
    ? Math.max(
        0,
        Math.ceil((timer.end ? timer.end - now : timer.remaining) / 1000),
      )
    : minutes * 60;
  const done = timer && (timer.finished || seconds === 0);
  useEffect(() => {
    if (done && sound && !alerted.current) {
      alerted.current = true;
      const audio = new AudioContext();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      gain.gain.value = 0.06;
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.25);
      oscillator.onended = () => void audio.close();
    }
  }, [done, sound]);
  const linked = entries.find((e) => e.id === timer?.taskId);
  async function complete(log: boolean) {
    if (!timer) return;
    setBusy(true);
    const start = new Date(timer.started);
    const date = localDay(start, timeZone);
    const time = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(start);
    try {
      if (
        entries.some((e) => e.id === timer.id) ||
        (await save(
          makeEntry("focus", timer.category + " session", {
            id: timer.id,
            status: "done",
            date,
            time,
            minutes: timer.length,
            data: {
              startedAt: start.toISOString(),
              endedAt: new Date(timer.end ?? Date.now()).toISOString(),
            },
            sourceId: linked?.id ?? null,
            roadmapId: linked?.roadmapId ?? null,
            goalId: linked?.goalId ?? null,
            milestoneId: linked?.milestoneId ?? null,
            description: timer.notes,
          }),
        ))
      ) {
        setTimer(null);
        close();
        if (log)
          create({
            kind: "activity",
            title: "Focus session" + (linked ? " · " + linked.title : ""),
            minutes: timer.length,
            date: today,
            sourceId: timer.id,
            description: timer.notes,
            goalId: linked?.goalId ?? null,
            roadmapId: linked?.roadmapId ?? null,
            milestoneId: linked?.milestoneId ?? null,
          });
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Focus session" close={close}>
      <div className="focus-timer">
        <span className="stat-icon lavender">
          <Clock3 size={20} />
        </span>
        <div className="timer-digits">
          {Math.floor(seconds / 60)
            .toString()
            .padStart(2, "0")}
          :{(seconds % 60).toString().padStart(2, "0")}
        </div>
        <p>
          {done
            ? "Session complete"
            : (timer?.category ?? "Make space for one thing.")}
        </p>
      </div>
      {!timer ? (
        <form
          className="form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            alerted.current = false;
            const start = Date.now();
            setNow(start);
            setTimer({
              id: crypto.randomUUID(),
              started: start,
              remaining: minutes * 60000,
              end: start + minutes * 60000,
              length: minutes,
              category: mode,
              taskId: task,
              notes,
            });
          }}
        >
          <div className="form-grid">
            <label>
              Session
              <select
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value);
                  setMinutes(
                    e.target.value === "Short break"
                      ? 5
                      : e.target.value === "Long break"
                        ? 15
                        : defaultMinutes,
                  );
                }}
              >
                <option>Focus</option>
                <option>Short break</option>
                <option>Long break</option>
              </select>
            </label>
            <label>
              Minutes
              <input
                type="number"
                min="1"
                max="180"
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                required
              />
            </label>
          </div>
          <label>
            Linked task
            <select value={task} onChange={(e) => setTask(e.target.value)}>
              <option value="">None</option>
              {forKind(entries, "task").map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Session notes
            <textarea
              value={notes}
              maxLength={24000}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <label className="check-label">
            <input
              type="checkbox"
              checked={sound}
              onChange={(e) => setSound(e.target.checked)}
            />{" "}
            Play completion sound while open
          </label>
          <button className="button primary">
            <CirclePlay size={17} /> Start timer
          </button>
        </form>
      ) : (
        <div className="modal-actions">
          <button
            className="button"
            disabled={busy}
            onClick={() => setTimer(null)}
          >
            {done ? "Dismiss" : "Reset"}
          </button>
          {done ? (
            <>
              <button
                className="button"
                disabled={busy}
                onClick={() => void complete(false)}
              >
                Save session
              </button>
              <button
                className="button primary"
                disabled={busy}
                onClick={() => void complete(true)}
              >
                Save and log activity
              </button>
            </>
          ) : (
            <button
              className="button primary"
              onClick={() => {
                const time = Date.now();
                setNow(time);
                setTimer(
                  timer.end
                    ? {
                        ...timer,
                        end: null,
                        remaining: Math.max(0, timer.end - time),
                      }
                    : { ...timer, end: time + timer.remaining },
                );
              }}
            >
              {timer.end ? <CirclePause size={17} /> : <CirclePlay size={17} />}{" "}
              {timer.end ? "Pause" : "Resume"}
            </button>
          )}
        </div>
      )}
    </Modal>
  );
}
export function Assistant({
  entries,
  save,
  edit,
  selected,
  select,
  demo,
  seed,
  onSeedUsed,
  today,
  autoContext,
}: {
  entries: Entry[];
  save: (e: Entry, q?: boolean) => Promise<boolean>;
  edit: (e: Entry) => void;
  selected?: string;
  select: (id?: string) => void;
  demo: boolean;
  seed?: { prompt: string; context: string };
  onSeedUsed: () => void;
  today: string;
  autoContext: boolean;
}) {
  const [prompt, setPrompt] = useState(""),
    [stream, setStream] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [mode, setMode] = useState("chat");
  const [pending, setPending] = useState<Entry[]>([]);
  const [receipt, setReceipt] = useState<{ title: string; href: string }[]>([]);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  const conversations = forKind(entries, "chat").sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const conversation = conversations.find((e) => e.id === selected);
  const history = conversation?.data.messages ?? [];
  const text = prompt || seed?.prompt || "";
  async function persist(records: Entry[]) {
    const remaining: Entry[] = [];
    const stored: { title: string; href: string }[] = [];
    for (const record of records) {
      if (await save(record, true)) {
        stored.push({
          title: record.title,
          href: record.kind === "roadmap" ? "#roadmaps/" + record.id : "#calendar/" + (record.date ?? today),
        });
      } else remaining.push(record);
    }
    setPending(remaining);
    setReceipt((previous) => [...previous, ...stored]);
    if (remaining.length) setError("Some items could not be saved. Retry without regenerating them.");
    return remaining.length === 0;
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!text.trim() || busy || pending.length) return;
    if (demo) {
      setError(
        "Sign in to a workspace with a configured AI provider to use MetaNotes AI.",
      );
      return;
    }
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError("");
    setStream("");
    setReceipt([]);
    try {
      const context =
        (autoContext ? seed?.context : undefined) ||
        (autoContext
          ? JSON.stringify(
              entries
                .filter(
                  (e) =>
                    active(e) && ["roadmap", "goal"].includes(e.kind),
                )
                .map((e) => ({
                  title: e.title,
                  kind: e.kind,
                  status: e.status,
                  milestones: e.data.milestones?.map(({ title, completedAt }) => ({ title, done: Boolean(completedAt) })),
                })),
            ).slice(0, 16000)
          : undefined);
      const response = await fetch("/api/ai", {
        ...post({
          mode,
          prompt: text,
          today,
          allowCreate: true,
          context,
          history: history
            .slice(-12)
            .map((m) => ({ ...m, content: m.content.slice(0, 4500) })),
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error((await response.json()).error);
      if (response.headers.get("content-type")?.includes("application/json")) {
        const data = await response.json();
        const requestedLinks = (text.match(/https?:\/\/[^\s<>"']+/gi) ?? []).flatMap((url) => {
          try {
            const normalized = new URL(url.replace(/[.,;!?]+$/, ""));
            return !normalized.username && !normalized.password && normalized.href.length <= 2048 ? [normalized.href] : [];
          } catch {
            return [];
          }
        });
        const records = mode === "roadmap" || data.kind === "roadmap"
          ? [roadmapFromAI(aiRoadmap.parse(data.plan ?? data))]
          : aiStudyPlan.parse(data).tasks.map((task, index) => makeEntry("task", task.title, {
            date: task.date ?? today,
            description: task.description,
            minutes: task.minutes,
            data: { resourceUrl: requestedLinks.find((url) => task.description.includes(url)) ?? (index === 0 ? requestedLinks[0] : undefined) },
          }));
        await persist(records);
        setPrompt("");
        onSeedUsed();
        return;
      }
      if (!response.body) throw new Error("The response was empty.");
      const reader = response.body.getReader(),
        decoder = new TextDecoder();
      let answer = "";
      for (
        let part = await reader.read();
        !part.done;
        part = await reader.read()
      ) {
        answer += decoder.decode(part.value, { stream: true });
        setStream(answer);
      }
      answer += decoder.decode();
      if (!answer.trim())
        throw new Error("The provider returned an empty response.");
      const record =
        conversation ?? makeEntry("chat", text.trim().slice(0, 70));
      if (
        await save(
          {
            ...record,
            data: {
              messages: [
                ...history,
                { role: "user" as const, content: text.trim() },
                { role: "assistant" as const, content: answer.slice(0, 24000) },
              ].slice(-100),
            },
          },
          true,
        )
      ) {
        select(record.id);
        setPrompt("");
        setStream("");
        onSeedUsed();
      } else
        setError(
          "The response is visible below. The conversation could not be saved.",
        );
    } catch (err) {
      setError(
        controller.signal.aborted
          ? "Generation stopped."
          : err instanceof Error
            ? err.message
            : "AI request failed.",
      );
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>MetaNotes AI</h1>
          <p>Build a learning roadmap, understand a topic, or practice your next skill.</p>
        </div>
        <button
          className="button primary"
          onClick={() => {
            select();
            setPrompt("");
            setStream("");
            setError("");
            onSeedUsed();
          }}
          disabled={busy}
        >
          <Plus size={17} /> New chat
        </button>
      </div>
      <div className="split">
        <section className="panel item-nav">
          {conversations.map((c) => (
            <button
              key={c.id}
              disabled={busy}
              className={"item-button " + (c.id === selected ? "selected" : "")}
              onClick={() => {
                select(c.id);
                setStream("");
                setError("");
              }}
            >
              <Sparkles size={16} />
              <span>{c.title}</span>
            </button>
          ))}
          {!conversations.length && <Empty>No saved chats.</Empty>}
        </section>
        <section className="panel chat">
          <div className="between">
            <h2>{conversation?.title ?? "Ask MetaNotes"}</h2>
            {conversation && (
              <button
                className="button small"
                onClick={() => edit(conversation)}
              >
                Manage chat
              </button>
            )}
          </div>
          <div className="messages" aria-live="polite">
            {history.map((m, i) => (
              <div className={"message " + m.role} key={i}>
                <strong>{m.role === "user" ? "You" : "MetaNotes"}</strong>
                {m.role === "assistant" ? (
                  <div className="markdown">
                    <Markdown
                      skipHtml
                      remarkPlugins={[remarkGfm]}
                      disallowedElements={["img"]}
                    >
                      {m.content}
                    </Markdown>
                  </div>
                ) : (
                  <p>{m.content}</p>
                )}
                {m.role === "assistant" && (
                  <button
                    className="quiet-button"
                    onClick={() =>
                      void navigator.clipboard.writeText(m.content)
                    }
                  >
                    Copy
                  </button>
                )}
              </div>
            ))}
            {stream && (
              <div className="message assistant">
                <strong>MetaNotes</strong>
                <div className="markdown">
                  <Markdown
                    skipHtml
                    remarkPlugins={[remarkGfm]}
                    disallowedElements={["img"]}
                  >
                    {stream}
                  </Markdown>
                </div>
              </div>
            )}
            {!history.length && !stream && (
              <div className="empty">
                <Sparkles size={25} />
                <p>What are you working on?</p>
                <button
                  className="button small"
                  onClick={() => {
                    setPrompt("Add a short study plan to my calendar for today.");
                    setMode("plan");
                  }}
                >
                  Plan study time
                </button>
              </div>
            )}
          </div>
          <form onSubmit={send} className="form-stack">
            <textarea
              aria-label="Message"
              rows={3}
              maxLength={6000}
              placeholder="Ask about a goal, idea, or plan…"
              value={text}
              onChange={(e) => {
                if (seed) onSeedUsed();
                setPrompt(e.target.value);
              }}
            />
            <div className="between">
              <select
                aria-label="AI action"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
              >
                <option value="chat">Ask a question</option>
                <option value="roadmap">Create and save a roadmap</option>
                <option value="plan">Add study tasks to calendar</option>
              </select>
              {busy ? (
                <button
                  type="button"
                  className="button"
                  onClick={() => abort.current?.abort()}
                >
                  Stop generating
                </button>
              ) : (
                <button className="button primary" disabled={!text.trim() || pending.length > 0}>
                  Send
                </button>
              )}
            </div>
            {receipt.length > 0 && (
              <div className="ai-saved-items" role="status">
                <strong>Saved to your workspace</strong>
                {receipt.map((item, index) => <a key={index} href={item.href}>{item.title}</a>)}
              </div>
            )}
            {pending.length > 0 && (
              <div className="inline wrap">
                <button type="button" className="button" disabled={busy} onClick={async () => {
                  setBusy(true);
                  setError("");
                  try { await persist(pending); } finally { setBusy(false); }
                }}>Retry saving {pending.length === 1 ? "item" : "items"}</button>
                <button type="button" className="button" disabled={busy} onClick={() => { setPending([]); setError(""); }}>Dismiss unsaved items</button>
              </div>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
          </form>
        </section>
      </div>

    </>
  );
}
export function browserZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
export const todayInZone = (zone?: string) => localDay(new Date(), zone);
