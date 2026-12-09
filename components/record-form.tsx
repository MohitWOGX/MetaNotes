"use client";
import { useState, type FormEvent } from "react";
import { Sparkles, Trash2 } from "lucide-react";
import {
  categories,
  forKind,
  makeEntry,
  type Draft,
  type Entry,
} from "@/lib/model";
import { jsonRequest, Modal, post } from "./ui";

export default function RecordForm({
  draft,
  entries,
  day,
  demo,
  close,
  save,
  remove,
  notify,
  logTask,
}: {
  draft: Draft;
  entries: Entry[];
  day: string;
  demo: boolean;
  close: () => void;
  save: (e: Entry) => Promise<boolean>;
  remove: (e: Entry) => Promise<boolean>;
  notify: (s: string) => void;
  logTask: (e: Draft) => void;
}) {
  const [description, setDescription] = useState(draft.description ?? "");
  const [linkedRoadmap, setLinkedRoadmap] = useState(draft.roadmapId ?? "");
  const [files, setFiles] = useState(draft.data?.files ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [aiDraft, setAiDraft] = useState("");
  const [confirm, setConfirm] = useState(false);
  const kind = draft.kind;
  const dateRelevant = [
    "task",
    "activity",
    "reflection",
    "goal",
    "roadmap",
    "note",
  ].includes(kind);
  const linkRelevant = ["task", "activity", "note"].includes(kind);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const data = { ...draft.data, files };
    if (kind === "goal")
      Object.assign(data, {
        metric: value("metric"),
        target: Number(value("target")),
        current: Number(value("current")),
      });
    if (kind === "reflection") Object.assign(data, { mood: value("mood") });
    if (kind === "habit")
      Object.assign(data, { frequency: form.getAll("frequency").map(Number) });
    if (kind === "category") Object.assign(data, { color: value("color") });
    try {
      setBusy(true);
      setError("");
      const fields: Partial<Entry> = {
        ...draft,
        description,
        data,
        date: dateRelevant ? value("date") || null : draft.date,
        time: value("time") || null,
        minutes: Number(value("minutes") || draft.minutes || 0),
        category: value("category") || draft.category || "",
        tags: value("tags")
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        goalId: value("goal") || null,
        roadmapId: linkRelevant ? linkedRoadmap || null : null,
        milestoneId: value("milestone") || null,
        folderId: value("folder") || null,
        priority: (value("priority") ||
          draft.priority ||
          "Medium") as Entry["priority"],
        status: (value("status") ||
          draft.status ||
          (kind === "activity" ? "done" : "active")) as Entry["status"],
      };
      const title =
        value("title") || (kind === "reflection" ? "Daily reflection" : "");
      delete fields.title;
      const item = makeEntry(kind, title, fields);
      if (await save(item)) close();
      else
        setError("Could not save this record. Your edits remain in this form.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check the form values.");
    } finally {
      setBusy(false);
    }
  }
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      data.append("file", file);
      const uploaded = await jsonRequest("/api/files", {
        method: "POST",
        body: data,
      });
      setFiles((current) => [...current, uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }
  async function reflect() {
    if (demo) {
      setError("Sign in to a configured workspace to generate a reflection.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const context = entries
        .filter(
          (e) =>
            e.date === (draft.date ?? day) &&
            e.kind === "activity" &&
            e.status === "done",
        )
        .map((e) => ({ title: e.title, minutes: e.minutes }));
      if (!context.length)
        throw new Error(
          "Log an activity for this day before drafting a summary.",
        );
      const response = await fetch(
        "/api/ai",
        post({
          mode: "reflection",
          prompt:
            "Draft a brief first-person reflection based on these completed activities.",
          context: JSON.stringify(context).slice(0, 16000),
        }),
      );
      if (!response.ok) throw new Error((await response.json()).error);
      setAiDraft(await response.text());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not draft a reflection.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function trash() {
    if (!draft.id) return;
    const record = entries.find((e) => e.id === draft.id);
    if (!record) return;
    if (record.status === "trash") {
      if (!confirm) {
        setConfirm(true);
        return;
      }
      if (await remove(record)) close();
    } else if (await save({ ...record, status: "trash" })) {
      notify("Moved to trash.");
      close();
    }
  }
  const currentRoadmap = entries.find((e) => e.id === linkedRoadmap);
  return (
    <Modal
      title={
        (draft.id ? "Edit " : "New ") +
        (kind === "reflection" ? "reflection" : kind)
      }
      close={close}
    >
      <form onSubmit={submit} className="form-stack">
        {kind !== "reflection" && (
          <label>
            Name
            <input
              name="title"
              defaultValue={draft.title}
              maxLength={200}
              required
              autoFocus
              placeholder={
                kind === "task" ? "What needs to get done?" : "Add a title"
              }
            />
          </label>
        )}
        {!["folder", "category"].includes(kind) &&
          !(kind === "note" && draft.data?.document) && (
            <label>
              {kind === "reflection" ? "What went well?" : "Description"}
              <textarea
                name="description"
                rows={kind === "reflection" ? 6 : 3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={24000}
                placeholder={
                  kind === "reflection"
                    ? "What did you learn or accomplish?"
                    : "Add details…"
                }
              />
            </label>
          )}
        {draft.data?.resourceUrl && (
          <a href={draft.data.resourceUrl} target="_blank" rel="noreferrer">Open saved study resource</a>
        )}
        {kind === "reflection" && (
          <>
            <label>
              Mood
              <select name="mood" defaultValue={draft.data?.mood ?? ""}>
                <option value="">Choose a mood</option>
                {["Great", "Good", "Neutral", "Low", "Difficult"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </label>
            <button
              className="button small"
              type="button"
              disabled={busy}
              onClick={() => void reflect()}
            >
              <Sparkles size={15} /> Draft with MetaNotes
            </button>
            {aiDraft && (
              <div className="preview-box">
                <p>{aiDraft}</p>
                <div className="inline">
                  <button
                    className="button small"
                    type="button"
                    onClick={() => {
                      setDescription(aiDraft);
                      setAiDraft("");
                    }}
                  >
                    Use draft
                  </button>
                  <button
                    className="button small"
                    type="button"
                    onClick={() => setAiDraft("")}
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        {dateRelevant && (
          <div className="form-grid">
            <label>
              {kind === "goal" || kind === "roadmap" ? "Target date" : "Date"}
              <input
                name="date"
                type="date"
                required={["task", "activity", "reflection"].includes(kind)}
                defaultValue={
                  draft.date ??
                  (["task", "activity", "reflection"].includes(kind) ? day : "")
                }
              />
            </label>
            {["task", "activity"].includes(kind) && (
              <label>
                {kind === "activity" ? "Start time" : "Scheduled time"}
                <input
                  name="time"
                  type="time"
                  defaultValue={draft.time ?? ""}
                />
              </label>
            )}
          </div>
        )}
        {["task", "activity", "goal", "roadmap"].includes(kind) && (
          <div className="form-grid">
            <label>
              Category
              <select name="category" defaultValue={draft.category ?? ""}>
                <option value="">None</option>
                {[
                  ...new Set([
                    ...categories,
                    ...forKind(entries, "category").map((e) => e.title),
                  ]),
                ].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {["task", "activity"].includes(kind) && (
              <label>
                Minutes
                <input
                  name="minutes"
                  type="number"
                  min="0"
                  max="1440"
                  defaultValue={draft.minutes ?? 0}
                />
              </label>
            )}
          </div>
        )}
        {["task", "goal"].includes(kind) && (
          <label>
            Priority
            <select name="priority" defaultValue={draft.priority ?? "Medium"}>
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
            </select>
          </label>
        )}
        {["task", "activity", "roadmap", "note"].includes(kind) && (
          <label>
            Status
            <select
              name="status"
              defaultValue={
                draft.status === "trash"
                  ? "active"
                  : (draft.status ?? (kind === "activity" ? "done" : "active"))
              }
            >
              <option value="active">
                {kind === "activity" ? "In progress" : "Active"}
              </option>
              {["task", "activity"].includes(kind) && (
                <option value="done">Completed</option>
              )}
              {kind === "roadmap" && <option value="paused">Paused</option>}
              <option value="archived">Archived</option>
            </select>
          </label>
        )}
        {kind === "goal" && (
          <>
            <label>
              Progress measured by
              <select
                name="metric"
                defaultValue={draft.data?.metric ?? "Manual"}
              >
                <option>Manual</option>
                <option>Tasks</option>
                <option>Minutes</option>
                <option>Milestones</option>
              </select>
            </label>
            <div className="form-grid">
              <label>
                Target
                <input
                  name="target"
                  type="number"
                  min="1"
                  max="1000000"
                  defaultValue={draft.data?.target ?? 100}
                  required
                />
              </label>
              <label>
                Manual progress
                <input
                  name="current"
                  type="number"
                  min="0"
                  max="1000000"
                  defaultValue={draft.data?.current ?? 0}
                />
              </label>
            </div>
          </>
        )}
        {(linkRelevant || kind === "roadmap") && (
          <label>
            Linked goal
            <select name="goal" defaultValue={draft.goalId ?? ""}>
              <option value="">None</option>
              {forKind(entries, "goal").map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
        )}
        {linkRelevant && (
          <>
            <label>
              Linked roadmap
              <select
                name="roadmap"
                value={linkedRoadmap}
                onChange={(e) => setLinkedRoadmap(e.target.value)}
              >
                <option value="">None</option>
                {forKind(entries, "roadmap").map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            </label>
            {currentRoadmap && (
              <label>
                Linked milestone
                <select
                  key={linkedRoadmap}
                  name="milestone"
                  defaultValue={draft.milestoneId ?? ""}
                >
                  <option value="">None</option>
                  {currentRoadmap.data.milestones?.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Tags
              <input
                name="tags"
                defaultValue={draft.tags?.join(", ")}
                placeholder="Separate with commas"
              />
            </label>
          </>
        )}
        {["folder", "note"].includes(kind) && (
          <label>
            Folder
            <select name="folder" defaultValue={draft.folderId ?? ""}>
              <option value="">Workspace</option>
              {forKind(entries, "folder")
                .filter((e) => e.id !== draft.id)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
            </select>
          </label>
        )}
        {kind === "category" && (
          <label>
            Color
            <input
              name="color"
              type="color"
              defaultValue={draft.data?.color ?? "#A78BFA"}
            />
          </label>
        )}
        {kind === "habit" && (
          <fieldset>
            <legend>Working days</legend>
            <div className="inline wrap">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d, i) => (
                <label key={d} className="check-label">
                  <input
                    type="checkbox"
                    name="frequency"
                    value={i}
                    defaultChecked={(
                      draft.data?.frequency ?? [0, 1, 2, 3, 4, 5, 6]
                    ).includes(i)}
                  />
                  {d}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {!demo && ["note", "activity"].includes(kind) && (
          <label>
            Attachments
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf,text/plain"
              onChange={(e) => void upload(e.target.files?.[0])}
            />
          </label>
        )}
        {files.map((file) => (
          <div className="between" key={file.path}>
            <a href={"/api/files?path=" + encodeURIComponent(file.path)}>
              {file.name}
            </a>
            <button
              type="button"
              className="quiet-button"
              onClick={() =>
                setFiles((value) => value.filter((f) => f.path !== file.path))
              }
            >
              Unlink
            </button>
          </div>
        ))}
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        {kind === "task" && draft.status === "done" && draft.id && (
          <button
            type="button"
            className="button small"
            disabled={entries.some(
              (e) =>
                e.kind === "activity" &&
                e.sourceId === draft.id &&
                e.status !== "trash",
            )}
            onClick={() =>
              logTask({
                kind: "activity",
                title: draft.title,
                description: description,
                date: draft.date,
                minutes: draft.minutes,
                category: draft.category,
                sourceId: draft.id,
                goalId: draft.goalId,
                roadmapId: draft.roadmapId,
                milestoneId: draft.milestoneId,
              })
            }
          >
            Log completed task as activity
          </button>
        )}
        <div className="modal-actions">
          {draft.id && (
            <button
              type="button"
              className="button danger"
              onClick={() => void trash()}
            >
              <Trash2 size={15} />
              {confirm
                ? "Confirm permanent deletion"
                : draft.status === "trash"
                  ? "Delete permanently"
                  : "Move to trash"}
            </button>
          )}
          <button className="button primary" disabled={busy}>
            {busy
              ? "Working…"
              : draft.status === "trash"
                ? "Restore and save"
                : "Save " + kind}
          </button>
        </div>
      </form>
    </Modal>
  );
}
