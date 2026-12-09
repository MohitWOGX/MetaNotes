"use client";
import { useState, type FormEvent } from "react";
import { roadmapResources } from "@/lib/roadmap-resources";
import {
  ArrowDown,
  ArrowUpRight,
  ArrowUp,
  Check,
  ChevronDown,
  Circle,
  FileText,
  Plus,
  Route,
  Sparkles,
} from "lucide-react";
import {
  active,
  aiRoadmap,
  displayDay,
  duration,
  makeEntry,
  roadmapProgress,
  roadmapFromAI,
  type Draft,
  type Entry,
  type Milestone,
} from "@/lib/model";
import {
  download,
  Empty,
  IconButton,
  jsonRequest,
  Modal,
  post,
  Progress,
} from "./ui";

const newStep = (title = ""): Milestone => ({
  id: crypto.randomUUID(),
  title,
  phase: "Milestones",
  description: "",
  date: null,
  minutes: 0,
  completedAt: null,
  optional: false,
  checklist: [],
});
export function roadmapMarkdown(entry: Entry) {
  return (
    "# " +
    entry.title +
    "\n\n" +
    entry.description +
    "\n\n" +
    (entry.data.milestones ?? [])
      .map(
        (m) =>
          "- [" +
          (m.completedAt ? "x" : " ") +
          "] " +
          m.phase +
          " / " +
          m.title +
          (m.date ? " (" + m.date + ")" : "") +
          "\n  " +
          m.description,
      )
      .join("\n")
  );
}
export default function Roadmaps({
  entries,
  selected,
  select,
  save,
  edit,
  create,
  demo,
  notify,
  today,
  openNote,
}: {
  entries: Entry[];
  selected?: string;
  select: (id: string) => void;
  save: (e: Entry, q?: boolean) => Promise<boolean>;
  edit: (e: Entry) => void;
  create: (d: Draft) => void;
  demo: boolean;
  notify: (s: string) => void;
  today: string;
  openNote: (id: string) => void;
}) {
  const [filter, setFilter] = useState("Active");
  const [wizard, setWizard] = useState(false);
  const [adaptive, setAdaptive] = useState(false);
  const [ai, setAi] = useState<ReturnType<typeof aiRoadmap.parse> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [celebrated, setCelebrated] = useState<string | null>(null);
  const [step, setStep] = useState<Milestone | null>(null);
  const roadmaps = entries.filter(
    (e) =>
      e.kind === "roadmap" &&
      (filter === "Archived"
        ? e.status === "archived"
        : active(e) || e.status === "paused"),
  );
  const roadmap = roadmaps.find((e) => e.id === selected) ?? roadmaps[0];
  const milestones = roadmap?.data.milestones ?? [];
  const current = milestones.find((m) => !m.completedAt && !m.optional)?.id;
  const phases = [...new Set(milestones.map((m) => m.phase || "Milestones"))];
  const commit = (next: Milestone[]) =>
    roadmap
      ? save({ ...roadmap, data: { ...roadmap.data, milestones: next } })
      : Promise.resolve(false);
  async function toggle(m: Milestone) {
    if (roadmap?.status === "paused" || roadmap?.status === "archived") return;
    if (
      (await commit(
        milestones.map((e) =>
          e.id === m.id
            ? {
                ...e,
                completedAt: e.completedAt ? null : new Date().toISOString(),
              }
            : e,
        ),
      ))
    ) {
      setCelebrated(m.completedAt ? null : m.id);
      if (!m.completedAt) notify("Milestone completed");
    }
  }
  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (demo)
        throw new Error(
          "Sign in to a workspace with a configured AI provider to generate a roadmap.",
        );
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const result = await jsonRequest(
        "/api/ai",
        post({
          mode: "roadmap",
          prompt: JSON.stringify({
            today,
            ...fields,
            objective: adaptive
              ? "Revise the remaining plan for " + roadmap?.title
              : fields.objective,
          }),
          context: adaptive
            ? JSON.stringify({
                objective: roadmap?.description,
                complete: milestones.filter((m) => m.completedAt),
                remaining: milestones.filter((m) => !m.completedAt),
              }).slice(0, 18000)
            : undefined,
        }),
      );
      const plan = aiRoadmap.parse(result);
      if (adaptive) {
        setAi(plan);
        return;
      }
      const item = roadmapFromAI(plan);
      if (await save(item, true)) {
        select(item.id);
        setWizard(false);
        notify("Roadmap saved");
      } else {
        setAi(plan);
        setError("Automatic save failed. Your roadmap is ready to review and retry.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not generate a roadmap.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function approve() {
    if (!ai) return;
    const valid = aiRoadmap.safeParse(ai);
    if (!valid.success) {
      setError("Give each milestone and the roadmap a title.");
      return;
    }
    setBusy(true);
    const planned = ai.milestones.map((m) => ({
      ...newStep(m.title),
      phase: m.phase,
      date: m.date,
      minutes: m.minutes,
      optional: m.optional,
      description: m.description,
      checklist: m.tasks.map((title) => ({
        id: crypto.randomUUID(),
        title,
        done: false,
      })),
    }));
    const item =
      adaptive && roadmap
        ? {
            ...roadmap,
            title: ai.title,
            description: ai.description,
            data: {
              ...roadmap.data,
              milestones: [
                ...milestones.filter((m) => m.completedAt),
                ...planned,
              ],
            },
          }
        : makeEntry("roadmap", ai.title, {
            description: ai.description,
            data: { milestones: planned },
          });
    if (await save(item)) {
      select(item.id);
      setWizard(false);
      setAi(null);
    }
    setBusy(false);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Roadmaps</h1>
          <p>Turn ambitious goals into clear, achievable steps.</p>
        </div>
        <div className="inline wrap">
          <button
            className="button"
            onClick={() => {
              setAdaptive(false);
              setAi(null);
              setError("");
              setWizard(true);
            }}
          >
            <Sparkles size={17} /> Generate with AI
          </button>
          <button
            className="button primary"
            onClick={() => create({ kind: "roadmap" })}
          >
            <Plus size={17} /> New roadmap
          </button>
        </div>
      </div>
      <div className="split">
        <section className="panel item-nav">
          <label>
            Roadmap status
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option>Active</option>
              <option>Archived</option>
            </select>
          </label>
          {roadmaps.map((r) => (
            <button
              className={
                roadmap?.id === r.id ? "item-button selected" : "item-button"
              }
              key={r.id}
              onClick={() => select(r.id)}
            >
              <Route size={17} />
              <span>{r.title}</span>
              <small>{roadmapProgress(r)}%</small>
            </button>
          ))}
          {!roadmaps.length && (
            <Empty>No {filter.toLowerCase()} roadmaps.</Empty>
          )}
        </section>
        {roadmap ? (
          <section className="panel roadmap-detail">
            <div className="between wrap">
              <div>
                <h2>{roadmap.title}</h2>
                <p className="muted">{roadmap.description}</p>
              </div>
              <div className="inline wrap">
                <button className="button small" onClick={() => edit(roadmap)}>
                  Edit
                </button>
                <button
                  className="button small"
                  onClick={() => {
                    setAdaptive(true);
                    setAi(null);
                    setError("");
                    setWizard(true);
                  }}
                >
                  Adapt with AI
                </button>
                <button
                  className="button small"
                  onClick={() =>
                    download(roadmap.title + ".md", roadmapMarkdown(roadmap))
                  }
                >
                  Export
                </button>
                <button
                  className="button small"
                  onClick={async () => {
                    const copy = makeEntry(
                      "roadmap",
                      ("Copy of " + roadmap.title).slice(0, 200),
                      {
                        description: roadmap.description,
                        goalId: roadmap.goalId,
                        date: roadmap.date,
                        category: roadmap.category,
                        data: {
                          milestones: milestones.map((m) => ({
                            ...m,
                            id: crypto.randomUUID(),
                            completedAt: null,
                            checklist: m.checklist.map((task) => ({
                              ...task,
                              id: crypto.randomUUID(),
                              done: false,
                            })),
                          })),
                        },
                      },
                    );
                    if (await save(copy)) select(copy.id);
                  }}
                >
                  Duplicate
                </button>
              </div>
            </div>
            <div className="progress-label">
              <Progress
                value={roadmapProgress(roadmap)}
                label="Roadmap completion"
              />
              <b>{roadmapProgress(roadmap)}%</b>
            </div>
            <div className="between muted">
              <span>
                {milestones.filter((m) => m.completedAt).length} /{" "}
                {milestones.length} milestones
              </span>
              <span>
                {roadmap.date ? "Target " + displayDay(roadmap.date) : ""}
              </span>
            </div>
            <div className="roadmap-tree">
              {phases.map((phase) => (
                <section key={phase}>
                  <h3>{phase}</h3>
                  {milestones
                    .filter((m) => m.phase === phase)
                    .map((m) => (
                      <details
                        key={m.id}
                        className={
                          "milestone " +
                          (m.completedAt
                            ? "complete"
                            : current === m.id
                              ? "current"
                              : "")
                        }
                        open={current === m.id || undefined}
                      >
                        <summary>
                          <span className={"milestone-node" + (celebrated === m.id ? " milestone-celebrate" : "")}>
                            {m.completedAt ? (
                              <Check size={15} />
                            ) : (
                              <Circle size={12} />
                            )}
                          </span>
                          <span>
                            <strong>{m.title}</strong>
                            <small>
                              {[
                                m.date ? displayDay(m.date) : null,
                                m.minutes ? duration(m.minutes) : null,
                                m.optional ? "Optional" : null,
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </small>
                          </span>
                          <ChevronDown size={17} />
                        </summary>
                        <div className="milestone-body">
                          <p>
                            {m.description ||
                              "Add an objective and completion criteria for this milestone."}
                          </p>
                          <div className="milestone-resources" aria-label="Free learning resources" role="group">
                            <strong>Free learning resources</strong>
                            <ul>
                              {roadmapResources(roadmap.title, m.title).map(({ label, href }) => (
                                <li key={href}>
                                  <a href={href} target="_blank" rel="noreferrer">
                                    {label} <ArrowUpRight size={13} aria-hidden="true" />
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                          {m.checklist.map((task) => (
                            <label className="check-label" key={task.id}>
                              <input
                                type="checkbox"
                                checked={task.done}
                                disabled={!active(roadmap)}
                                onChange={() =>
                                  void commit(
                                    milestones.map((item) =>
                                      item.id === m.id
                                        ? {
                                            ...m,
                                            checklist: m.checklist.map((t) =>
                                              t.id === task.id
                                                ? { ...t, done: !t.done }
                                                : t,
                                            ),
                                          }
                                        : item,
                                    ),
                                  )
                                }
                              />
                              {task.title}
                            </label>
                          ))}
                          {entries
                            .filter(
                              (e) =>
                                e.roadmapId === roadmap.id &&
                                e.milestoneId === m.id &&
                                active(e),
                            )
                            .map((e) => (
                              <button
                                className="quiet-button"
                                key={e.id}
                                onClick={() =>
                                  e.kind === "note" ? openNote(e.id) : edit(e)
                                }
                              >
                                <FileText size={14} />
                                {e.title}
                              </button>
                            ))}
                          <div className="inline wrap">
                            <button
                              className={
                                "button small " +
                                (m.completedAt ? "" : "primary")
                              }
                              disabled={!active(roadmap)}
                              onClick={() => void toggle(m)}
                            >
                              {m.completedAt ? "Reopen" : "Mark complete"}
                            </button>
                            <button
                              className="button small"
                              onClick={() => setStep(m)}
                            >
                              Edit milestone
                            </button>
                            {m.completedAt && (
                              <button
                                className="button small"
                                disabled={entries.some(
                                  (e) =>
                                    e.kind === "activity" &&
                                    e.sourceId === m.id &&
                                    active(e),
                                )}
                                onClick={() =>
                                  create({
                                    kind: "activity",
                                    title: m.title,
                                    roadmapId: roadmap.id,
                                    milestoneId: m.id,
                                    goalId: roadmap.goalId,
                                    sourceId: m.id,
                                    date: today,
                                    minutes: Math.min(1440, m.minutes),
                                  })
                                }
                              >
                                Log activity
                              </button>
                            )}
                            <IconButton
                              label="Move milestone up"
                              onClick={() => {
                                const index = milestones.indexOf(m);
                                if (index <= 0) return;
                                const next = [...milestones];
                                [next[index - 1], next[index]] = [
                                  next[index],
                                  next[index - 1],
                                ];
                                void commit(next);
                              }}
                            >
                              <ArrowUp size={14} />
                            </IconButton>
                            <IconButton
                              label="Move milestone down"
                              onClick={() => {
                                const index = milestones.indexOf(m);
                                if (index >= milestones.length - 1) return;
                                const next = [...milestones];
                                [next[index + 1], next[index]] = [
                                  next[index],
                                  next[index + 1],
                                ];
                                void commit(next);
                              }}
                            >
                              <ArrowDown size={14} />
                            </IconButton>
                          </div>
                        </div>
                      </details>
                    ))}
                </section>
              ))}
            </div>
            <button className="button" onClick={() => setStep(newStep())}>
              <Plus size={17} /> Add milestone
            </button>
          </section>
        ) : (
          <section className="panel">
            <Empty
              action="New roadmap"
              onClick={() => create({ kind: "roadmap" })}
            >
              Start with a goal you want to achieve.
            </Empty>
          </section>
        )}
      </div>
      {step && (
        <Modal
          title={step.title ? "Edit milestone" : "Add milestone"}
          close={() => setStep(null)}
        >
          <form
            className="form-stack"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const labels = String(f.get("checklist") ?? "")
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean);
              const next = {
                ...step,
                title: String(f.get("title")).trim(),
                phase: String(f.get("phase")).trim() || "Milestones",
                description: String(f.get("description")),
                date: String(f.get("date")) || null,
                minutes: Number(f.get("minutes")),
                optional: f.has("optional"),
                checklist: labels.map(
                  (title) =>
                    step.checklist.find((t) => t.title === title) ?? {
                      id: crypto.randomUUID(),
                      title,
                      done: false,
                    },
                ),
              };
              if (
                await commit([
                  ...milestones.map((m) => (m.id === step.id ? next : m)),
                  ...(!milestones.some((m) => m.id === step.id) ? [next] : []),
                ])
              )
                setStep(null);
            }}
          >
            <label>
              Title
              <input
                name="title"
                required
                maxLength={200}
                defaultValue={step.title}
              />
            </label>
            <label>
              Phase
              <input name="phase" maxLength={100} defaultValue={step.phase} />
            </label>
            <label>
              Objective and completion criteria
              <textarea
                name="description"
                maxLength={4000}
                rows={3}
                defaultValue={step.description}
              />
            </label>
            <label>
              Checklist, one task per line
              <textarea
                name="checklist"
                rows={3}
                defaultValue={step.checklist
                  .map((task) => task.title)
                  .join("\n")}
              />
            </label>
            <div className="form-grid">
              <label>
                Target date
                <input name="date" type="date" defaultValue={step.date ?? ""} />
              </label>
              <label>
                Estimated minutes
                <input
                  name="minutes"
                  type="number"
                  min="0"
                  max="100000"
                  defaultValue={step.minutes}
                />
              </label>
            </div>
            <label className="check-label">
              <input
                name="optional"
                type="checkbox"
                defaultChecked={step.optional}
              />{" "}
              Optional milestone
            </label>
            <div className="modal-actions">
              {milestones.some((m) => m.id === step.id) && (
                <button
                  type="button"
                  className="button danger"
                  onClick={async () => {
                    if (
                      confirm("Remove this milestone?") &&
                      (await commit(milestones.filter((m) => m.id !== step.id)))
                    )
                      setStep(null);
                  }}
                >
                  Remove milestone
                </button>
              )}
              <button className="button primary">Save milestone</button>
            </div>
          </form>
        </Modal>
      )}
      {wizard && (
        <Modal
          title={
            ai
              ? "Review your roadmap"
              : adaptive
                ? "Adapt roadmap"
                : "Generate a roadmap"
          }
          close={() => {
            if (!busy) setWizard(false);
          }}
          wide
        >
          {ai ? (
            <div className="form-stack">
              {adaptive && (
                <section className="preview-box">
                  <h3>Current remaining milestones</h3>
                  {milestones
                    .filter((m) => !m.completedAt)
                    .map((m) => (
                      <p key={m.id}>
                        {m.title}
                        {m.date ? " · " + displayDay(m.date) : ""}
                      </p>
                    ))}
                  <p className="muted">
                    Completed milestones will be kept. The milestones below will
                    replace the remaining steps.
                  </p>
                </section>
              )}
              <label>
                Title
                <input
                  value={ai.title}
                  onChange={(e) => setAi({ ...ai, title: e.target.value })}
                />
              </label>
              <label>
                Objective
                <textarea
                  value={ai.description}
                  onChange={(e) =>
                    setAi({ ...ai, description: e.target.value })
                  }
                />
              </label>
              {ai.milestones.map((m, i) => (
                <label key={i}>
                  {m.phase} · {duration(m.minutes)}
                  <input
                    value={m.title}
                    onChange={(e) =>
                      setAi({
                        ...ai,
                        milestones: ai.milestones.map((step, j) =>
                          i === j ? { ...step, title: e.target.value } : step,
                        ),
                      })
                    }
                  />
                  <small>{m.description}</small>
                </label>
              ))}
              <div className="modal-actions">
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => setAi(null)}
                >
                  Back
                </button>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => void approve()}
                >
                  Approve and save
                </button>
              </div>
            </div>
          ) : (
            <form className="form-stack" onSubmit={generate}>
              <label>
                {adaptive ? "What changed?" : "What do you want to achieve?"}
                <textarea
                  name={adaptive ? "change" : "objective"}
                  required
                  maxLength={2000}
                  rows={3}
                />
              </label>
              <div className="form-grid">
                <label>
                  Current level
                  <select name="current">
                    <option>Beginner</option>
                    <option>Intermediate</option>
                    <option>Advanced</option>
                  </select>
                </label>
                <label>
                  Target level
                  <input name="target" maxLength={150} />
                </label>
                <label>
                  Hours per day
                  <input
                    name="hours"
                    type="number"
                    defaultValue="1"
                    min=".25"
                    max="24"
                    step=".25"
                    required
                  />
                </label>
                <label>
                  Deadline
                  <input name="deadline" type="date" />
                </label>
                <label>
                  Duration (weeks)
                  <input name="weeks" type="number" min="1" max="104" />
                </label>
                <label>
                  Resource budget
                  <input name="budget" maxLength={100} />
                </label>
              </div>
              <label>
                Prior knowledge and learning style
                <textarea name="experience" maxLength={1500} />
              </label>
              <button className="button primary" disabled={busy}>
                <Sparkles size={16} />
                {busy ? "Generating…" : "Generate preview"}
              </button>
            </form>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
