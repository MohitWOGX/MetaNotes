"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Download, LogOut, Plus } from "lucide-react";
import { makeEntry, type Draft, type Entry } from "@/lib/model";
import { noteMarkdown } from "./notes";
import { roadmapMarkdown } from "./roadmaps";
import { download, Empty, jsonRequest, Modal, PanelHead, post } from "./ui";
import { browserZone } from "./productivity";

export function Preferences({
  current,
  save,
  close,
  onboarding = false,
}: {
  current?: Entry;
  save: (e: Entry, q?: boolean) => Promise<boolean>;
  close?: () => void;
  onboarding?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const f = new FormData(event.currentTarget);
    const title = String(f.get("name") || "My workspace");
    const data: Entry["data"] = {
      ...current?.data,
      theme: String(f.get("theme")) as "dark" | "light" | "system",
      timezone: String(f.get("zone") || browserZone()),
      accent: String(f.get("accent") || "Violet") as "Violet" | "Blue" | "Mint",
      density: String(f.get("density") || "Comfortable") as
        "Comfortable" | "Compact",
      reduceMotion: f.has("reduceMotion"),
      interests: String(f.get("interests") || ""),
      targetMinutes: Number(f.get("target") || 60),
      focusMinutes: Number(f.get("focus") || 25),
      context: f.has("context"),
      reminder: f.has("reminder"),
      quietStart: Number(f.get("quietStart") ?? 22),
      quietEnd: Number(f.get("quietEnd") ?? 7),
      onboarded: true,
    };
    try {
      if (
        await save(
          current
            ? { ...current, title, data }
            : makeEntry("settings", title, { data }),
        )
      )
        close?.();
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="form-stack preferences" onSubmit={submit}>
      <div className="form-grid">
        <label>
          Preferred name
          <input
            name="name"
            maxLength={80}
            defaultValue={
              current?.title === "My workspace" ? "" : current?.title
            }
            placeholder="Your name"
          />
        </label>
        <label>
          Theme
          <select name="theme" defaultValue={current?.data.theme ?? "dark"}>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="system">System</option>
          </select>
        </label>
        <label>
          Time zone
          <input
            name="zone"
            defaultValue={current?.data.timezone ?? browserZone()}
            placeholder="Asia/Kolkata"
          />
        </label>
        <label>
          Interests
          <input
            name="interests"
            maxLength={500}
            defaultValue={current?.data.interests ?? ""}
            placeholder="Learning, fitness, design…"
          />
        </label>
        <label>
          Daily target (minutes)
          <input
            name="target"
            type="number"
            min="1"
            max="1440"
            defaultValue={current?.data.targetMinutes ?? 60}
          />
        </label>
        <label>
          Default focus (minutes)
          <input
            name="focus"
            type="number"
            min="1"
            max="180"
            defaultValue={current?.data.focusMinutes ?? 25}
          />
        </label>
        {!onboarding && (
          <>
            <label>
              Accent
              <select
                name="accent"
                defaultValue={current?.data.accent ?? "Violet"}
              >
                <option>Violet</option>
                <option>Blue</option>
                <option>Mint</option>
              </select>
            </label>
            <label>
              Density
              <select
                name="density"
                defaultValue={current?.data.density ?? "Comfortable"}
              >
                <option>Comfortable</option>
                <option>Compact</option>
              </select>
            </label>
          </>
        )}
      </div>
      {!onboarding && (
        <label className="check-label">
          <input
            name="reduceMotion"
            type="checkbox"
            defaultChecked={current?.data.reduceMotion ?? false}
          />{" "}
          Reduce motion
        </label>
      )}
      <label className="check-label">
        <input
          name="context"
          type="checkbox"
          defaultChecked={current?.data.context ?? false}
        />{" "}
        Include today’s tasks and activities in AI chat
      </label>
      <label className="check-label">
        <input
          name="reminder"
          type="checkbox"
          defaultChecked={current?.data.reminder ?? false}
        />{" "}
        Enable scheduled in-app reminders
      </label>
      <div className="form-grid">
        <label>
          Quiet hours start (local hour)
          <input
            name="quietStart"
            type="number"
            min="0"
            max="23"
            defaultValue={current?.data.quietStart ?? 22}
          />
        </label>
        <label>
          Quiet hours end (local hour)
          <input
            name="quietEnd"
            type="number"
            min="0"
            max="23"
            defaultValue={current?.data.quietEnd ?? 7}
          />
        </label>
      </div>
      <div className="modal-actions">
        {onboarding && (
          <button
            type="button"
            className="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              if (
                await save(
                  makeEntry("settings", "My workspace", {
                    data: { onboarded: true, timezone: browserZone() },
                  }),
                )
              )
                close?.();
              setBusy(false);
            }}
          >
            Skip for now
          </button>
        )}
        <button className="button primary" disabled={busy}>
          {busy
            ? "Saving…"
            : onboarding
              ? "Open workspace"
              : "Save preferences"}
        </button>
      </div>
    </form>
  );
}
export default function Settings({
  entries,
  email,
  demo,
  save,
  edit,
  create,
  notify,
}: {
  entries: Entry[];
  email?: string;
  demo: boolean;
  save: (e: Entry, q?: boolean) => Promise<boolean>;
  edit: (e: Entry) => void;
  create: (d: Draft) => void;
  notify: (s: string) => void;
}) {
  const router = useRouter();
  const [remove, setRemove] = useState(false),
    [confirm, setConfirm] = useState(""),
    [busy, setBusy] = useState(false);
  const profile = entries.find((e) => e.kind === "settings");
  const trash = entries.filter((e) => e.status === "trash");
  async function account(action: string, emailValue?: string) {
    setBusy(true);
    try {
      await jsonRequest("/api/auth", post({ action, email: emailValue }));
      if (action === "reset" || action === "email")
        notify("Check your email for the confirmation link.");
      else router.push("/welcome");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Account request failed.");
    } finally {
      setBusy(false);
    }
  }
  function csvField(value: unknown) {
    const text = String(value ?? "").replace(/^[\s\u0000-\u001f]+/, "");
    return (
      '"' +
      (/^[=+\-@]/.test(text) ? "'" : "") +
      text.replaceAll('"', '""') +
      '"'
    );
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Settings</h1>
          <p>Make MetaNotes work the way you do.</p>
        </div>
      </div>
      <div className="stack">
        <section className="panel">
          <PanelHead title="Workspace preferences" />
          <Preferences
            key={profile?.id ?? "new"}
            current={profile}
            save={save}
          />
        </section>
        <section className="panel">
          <PanelHead
            title="Activity categories"
            action="Custom category"
            onClick={() => create({ kind: "category" })}
          />
          <div className="detail-content inline wrap">
            {entries
              .filter((e) => e.kind === "category" && e.status === "active")
              .map((e) => (
                <button
                  key={e.id}
                  className="button small"
                  onClick={() => edit(e)}
                >
                  <i
                    className="custom-dot"
                    style={{ background: e.data.color }}
                  />
                  {e.title}
                </button>
              ))}
            <button
              className="button small"
              onClick={() => create({ kind: "category" })}
            >
              <Plus size={15} /> Add category
            </button>
          </div>
        </section>
        <section className="panel">
          <PanelHead title="Account" />
          <div className="detail-content stack">
            {demo ? (
              <>
                <p className="muted">
                  You’re using the interactive demo. Changes are stored in this
                  browser.
                </p>
                <Link className="button" href="/auth?mode=signup">
                  Create an account
                </Link>
              </>
            ) : (
              <>
                <p>{email}</p>
                <form
                  className="inline wrap"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void account(
                      "email",
                      String(new FormData(e.currentTarget).get("email")),
                    );
                  }}
                >
                  <input
                    name="email"
                    type="email"
                    required
                    aria-label="New email address"
                    placeholder="New email address"
                  />
                  <button className="button small" disabled={busy}>
                    Change email
                  </button>
                </form>
                <div className="inline wrap">
                  <button
                    className="button small"
                    onClick={() => void account("reset", email)}
                    disabled={busy}
                  >
                    Reset password
                  </button>
                  <button
                    className="button small"
                    onClick={() => void account("signout")}
                    disabled={busy}
                  >
                    <LogOut size={15} /> Sign out
                  </button>
                  <button
                    className="button small danger"
                    onClick={() => setRemove(true)}
                  >
                    Delete account
                  </button>
                </div>
              </>
            )}
          </div>
        </section>
        <section className="panel">
          <PanelHead title="Export data" />
          <div className="detail-content inline wrap">
            <button
              className="button small"
              onClick={() =>
                download(
                  "metanotes-workspace.json",
                  JSON.stringify(entries, null, 2),
                  "application/json",
                )
              }
            >
              <Download size={15} /> Workspace JSON
            </button>
            <button
              className="button small"
              onClick={() =>
                download(
                  "metanotes-activity.csv",
                  [
                    "date,time,title,category,minutes,status",
                    ...entries
                      .filter(
                        (e) => e.kind === "activity" && e.status !== "trash",
                      )
                      .map((e) =>
                        [
                          e.date,
                          e.time,
                          e.title,
                          e.category,
                          e.minutes,
                          e.status,
                        ]
                          .map(csvField)
                          .join(","),
                      ),
                  ].join("\n"),
                  "text/csv",
                )
              }
            >
              <Download size={15} /> Activity CSV
            </button>
            <button
              className="button small"
              onClick={() =>
                download(
                  "metanotes-notes.md",
                  entries
                    .filter((e) => e.kind === "note" && e.status !== "trash")
                    .map(
                      (e) =>
                        "# " +
                        e.title +
                        "\n\n" +
                        (e.data.document
                          ? noteMarkdown(e.data.document)
                          : e.description),
                    )
                    .join("\n\n---\n\n"),
                  "text/markdown",
                )
              }
            >
              Notes Markdown
            </button>
            <button
              className="button small"
              onClick={() =>
                download(
                  "metanotes-roadmaps.md",
                  entries
                    .filter((e) => e.kind === "roadmap" && e.status !== "trash")
                    .map(roadmapMarkdown)
                    .join("\n\n---\n\n"),
                  "text/markdown",
                )
              }
            >
              Roadmaps Markdown
            </button>
          </div>
        </section>
        <section className="panel">
          <PanelHead title="Trash" />
          <div className="detail-content">
            {trash.length ? (
              trash.map((e) => (
                <div className="between summary-row" key={e.id}>
                  <span>{e.title}</span>
                  <button className="button small" onClick={() => edit(e)}>
                    Manage
                  </button>
                </div>
              ))
            ) : (
              <Empty>Trash is empty.</Empty>
            )}
          </div>
        </section>
      </div>
      {remove && (
        <Modal title="Delete your account" close={() => setRemove(false)}>
          <div className="form-stack">
            <p>
              This removes your account, workspace records and stored
              attachments. Enter DELETE to confirm.
            </p>
            <input
              aria-label="Type DELETE"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <button
              className="button danger"
              disabled={confirm !== "DELETE" || busy}
              onClick={() => void account("delete")}
            >
              Permanently delete account
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
