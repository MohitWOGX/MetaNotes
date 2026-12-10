"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { flushSync } from "react-dom";
import { setSiteTheme, useSiteTheme } from "@/lib/site-theme";
import { revealTheme } from "@/lib/ink-reveal";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  Bell,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ChevronsUpDown,
  CircleHelp,
  Clock3,
  Flag,
  House,
  LogOut,
  Presentation,
  Menu,
  Moon,
  NotebookPen,
  PanelLeftClose,
  PanelRight,
  Plus,
  Route,
  Search,
  Settings as SettingsIcon,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import {
  active,
  forKind,
  localDay,
  makeEntry,
  type Draft,
  type Entry,
} from "@/lib/model";
import { useWorkspace } from "./use-workspace";
import { IconButton, Empty, Modal, jsonRequest, post } from "./ui";
import Today from "./today";
import Whiteboard from "./whiteboard";
import { MetaMark } from "./meta-mark";
import QuickCapture from "./quick-capture";
import RecordForm from "./record-form";
import { Activities, Assistant, Focus, Goals, Insights } from "./productivity";
import WorkspaceLoader from "./workspace-loader";

const Notes = dynamic(() => import("./notes"), {
  loading: () => <WorkspaceLoader label="Opening notes" variant="compact" />,
});
const Calendar = dynamic(() => import("./calendar"), {
  loading: () => <WorkspaceLoader label="Opening calendar" variant="compact" />,
});
const Roadmaps = dynamic(() => import("./roadmaps"), {
  loading: () => <WorkspaceLoader label="Opening roadmaps" variant="compact" />,
});
const Settings = dynamic(() => import("./settings"), {
  loading: () => <WorkspaceLoader label="Opening settings" variant="compact" />,
});
const Preferences = dynamic(() =>
  import("./settings").then((m) => m.Preferences),
);
const nav = [
  { label: "Today", icon: House },
  { label: "Calendar", icon: CalendarDays },
  { label: "Activity", icon: Activity },
  { label: "Notes", icon: NotebookPen },
  { label: "Whiteboard", icon: Presentation },
  { label: "Roadmaps", icon: Route },
  { label: "Goals", icon: Flag },
  { label: "Insights", icon: ChartNoAxesColumnIncreasing },
  { label: "MetaNotes AI", icon: Sparkles },
  { label: "Settings", icon: SettingsIcon },
];
const pageByKind: Partial<Record<Entry["kind"], string>> = {
  note: "Notes",
  roadmap: "Roadmaps",
  chat: "MetaNotes AI",
  goal: "Goals",
  habit: "Goals",
  activity: "Activity",
  task: "Today",
  reflection: "Today",
};
function slug(page: string) {
  return page.toLowerCase().replaceAll(" ", "-");
}
function Palette({
  entries,
  demo,
  actions,
  close,
  open,
}: {
  entries: Entry[];
  demo: boolean;
  actions: { label: string; run: () => void }[];
  close: () => void;
  open: (entry: Entry) => void;
}) {
  const [query, setQuery] = useState(""),
    [remote, setRemote] = useState<{ query: string; entries: Entry[] } | null>(
      null,
    ),
    [index, setIndex] = useState(0);
  const q = query.trim().toLowerCase();
  useEffect(() => {
    if (!q || demo) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        void jsonRequest("/api/entries?q=" + encodeURIComponent(q), {
          signal: controller.signal,
        })
          .then((result) => setRemote({ query: q, entries: result.entries }))
          .catch(() => {
            if (!controller.signal.aborted)
              setRemote({ query: q, entries: [] });
          }),
      240,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, demo]);
  const local = entries
    .filter(
      (e) =>
        active(e) &&
        pageByKind[e.kind] &&
        q.split(/\s+/).every((word) =>
          [e.title, e.description, ...e.tags].join(" ").toLowerCase().includes(word),
        ),
    )
    .slice(0, 12);
  const matched =
    remote?.query === q
      ? [
          ...new Map(
            [...local, ...remote.entries].map((e) => [e.id, e]),
          ).values(),
        ]
      : local;
  const matches = [
    ...actions.filter((a) => a.label.toLowerCase().includes(q)),
    ...(q
      ? matched.map((entry) => ({
          label: entry.title,
          run: () => open(entry),
          detail: entry.kind,
        }))
      : []),
  ];
  function mark(label: string) {
    const at = label.toLowerCase().indexOf(q);
    return q && at >= 0 ? (
      <>
        {label.slice(0, at)}
        <mark>{label.slice(at, at + q.length)}</mark>
        {label.slice(at + q.length)}
      </>
    ) : (
      label
    );
  }
  return (
    <Modal title="Search workspace" close={close}>
      <div
        className="form-stack"
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setIndex((i) =>
              Math.min(
                Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)),
                Math.max(0, matches.length - 1),
              ),
            );
          }
          if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
            e.preventDefault();
            if (matches[index]) {
              close();
              matches[index].run();
            }
          }
        }}
      >
        <input
          type="search"
          autoFocus
          aria-label="Search or run a command"
          placeholder="Search or run a command…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
        />
        <div className="command-list">
          {matches.slice(0, 25).map((action, i) => (
            <button
              className={"item-button " + (i === index ? "selected" : "")}
              key={i}
              onClick={() => {
                close();
                action.run();
              }}
            >
              <Search size={15} />
              <span>{mark(action.label)}</span>
              {"detail" in action && <small>{String(action.detail)}</small>}
            </button>
          ))}
          {!matches.length && (
            <Empty>
              {demo || remote?.query === q
                ? "No matching records or commands."
                : "Searching workspace…"}
            </Empty>
          )}
        </div>
      </div>
    </Modal>
  );
}
export default function Workspace({
  demo = false,
  email,
}: {
  demo?: boolean;
  email?: string;
}) {
  const { entries, loading, loadError, notice, save, remove, notify } =
    useWorkspace(demo);
  const [page, setPage] = useState("Today"),
    [selected, setSelected] = useState<string>(),
    [picked, setPicked] = useState<string>();
  const [draft, setDraft] = useState<Draft | null>(null),
    [overlay, setOverlay] = useState(""),
    [collapsed, setCollapsed] = useState(false),
    [context, setContext] = useState(true);
  const theme = useSiteTheme();
  const [seed, setSeed] = useState<{ prompt: string; context: string }>();
  const [clock, setClock] = useState<Date | null>(null);
  const settings = entries.find((e) => e.kind === "settings");
  const timezone = settings?.data.timezone;
  const today = clock ? localDay(clock, timezone) : "2026-01-01";
  const date = picked ?? today;
  const displayName =
    settings?.title && settings.title !== "My workspace"
      ? settings.title
      : demo
        ? "Alex"
        : (email?.split("@")[0] ?? "");
  const appliedTheme = theme ?? settings?.data.theme ?? "dark";
  const recoveryScope = demo ? "demo" : encodeURIComponent(email ?? "account");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  async function logout() {
    setLoggingOut(true);
    setLogoutError("");
    try {
      await jsonRequest("/api/auth", post({ action: "signout" }));
      window.location.replace("/auth");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Could not log out.");
      setLoggingOut(false);
    }
  }

  function navigate(next: string, id?: string) {
    setPage(next);
    setSelected(id);
    setOverlay("");
    history.replaceState(null, "", "#" + slug(next) + (id ? "/" + id : ""));
  }
  function choose(id?: string) {
    setSelected(id);
    history.replaceState(null, "", "#" + slug(page) + (id ? "/" + id : ""));
  }
  useEffect(() => {
    function readHash() {
      const [section, id] = location.hash.slice(1).split("/");
      const match = nav.find((n) => slug(n.label) === section);
      if (match) {
        setPage(match.label);
        if (match.label === "Calendar" && id && /^\d{4}-\d{2}-\d{2}$/.test(id) && Number.isFinite(Date.parse(id))) {
          setPicked(id);
          setSelected(undefined);
        } else setSelected(id || undefined);
      }
    }
    readHash();
    window.addEventListener("hashchange", readHash);
    const tick = () => setClock(new Date());
    const initial = setTimeout(tick, 0);
    const timer = setInterval(tick, 15_000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      window.removeEventListener("hashchange", readHash);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = appliedTheme;

  }, [appliedTheme]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOverlay((o) => (o === "search" ? "" : "search"));
      }
      if (
        e.key === "+" &&
        !(
          e.target instanceof HTMLElement &&
          (e.target.closest("input,textarea,select,dialog") ||
            e.target.isContentEditable)
        )
      ) {
        e.preventDefault();
        setOverlay("create");
      }
      if (e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        setOverlay("capture");
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  function create(next: Draft) {
    setOverlay("");
    if (next.kind === "task" && !next.id) {
      const max = Math.max(
        -1,
        ...entries
          .filter((e) => e.kind === "task" && e.date === (next.date ?? date))
          .map((e) => e.position),
      );
      setDraft({ ...next, position: max + 1 });
      return;
    }
    if (next.kind === "reflection" && !next.id) {
      setDraft(
        entries.find(
          (e) =>
            e.kind === "reflection" &&
            e.date === (next.date ?? date) &&
            active(e),
        ) ?? next,
      );
      return;
    }
    setDraft(next);
  }
  function edit(entry: Entry) {
    setOverlay("");
    setDraft(entry);
  }
  async function saveForm(entry: Entry) {
    const success = await save(entry);
    if (success && !draft?.id && ["roadmap", "note"].includes(entry.kind))
      navigate(pageByKind[entry.kind]!, entry.id);
    return success;
  }
  async function toggle(entry: Entry) {
    const done = entry.status === "done";
    if (await save({ ...entry, status: done ? "active" : "done" }, true))
      notify(done ? "Task reopened" : "Task completed");
  }
  function openResult(entry: Entry) {
    const next = pageByKind[entry.kind];
    if (entry.data.whiteboard) navigate("Whiteboard");
    else if (next) navigate(next, entry.id);
    if (entry.date) setPicked(entry.date);
    if (!["note", "roadmap", "chat"].includes(entry.kind)) edit(entry);
  }
  async function reorder(id: string, target: Entry) {
    if (id === target.id) return;
    const list = forKind(entries, "task")
      .filter((e) => e.date === target.date)
      .sort(
        (a, b) =>
          a.position - b.position || a.createdAt.localeCompare(b.createdAt),
      );
    const from = list.findIndex((e) => e.id === id),
      to = list.findIndex((e) => e.id === target.id);
    if (from < 0 || to < 0) return;
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    for (const [position, row] of list.entries())
      if (
        row.position !== position &&
        !(await save({ ...row, position }, true))
      )
        break;
  }
  const changeTheme = (point?: { x: number; y: number }) => {
    const currentIsLight =
      appliedTheme === "light" ||
      (appliedTheme === "system" &&
        matchMedia("(prefers-color-scheme: light)").matches);
    const next = currentIsLight ? "dark" : "light";
    revealTheme(
      () => {
        flushSync(() => setSiteTheme(next));
      },
      point ?? { x: innerWidth / 2, y: innerHeight / 2 },
      !!settings?.data.reduceMotion,
    );
  };
  const quick = [
    { label: "Quick capture", icon: NotebookPen, run: () => setOverlay("capture") },
    {
      label: "Log activity",
      icon: Activity,
      run: () => create({ kind: "activity", date }),
    },
    {
      label: "Add task",
      icon: CalendarDays,
      run: () => create({ kind: "task", date }),
    },
    {
      label: "Create note",
      icon: NotebookPen,
      run: () => create({ kind: "note" }),
    },
    {
      label: "Start focus session",
      icon: Clock3,
      run: () => setOverlay("focus"),
    },
    { label: "Create goal", icon: Flag, run: () => create({ kind: "goal" }) },
    { label: "Generate roadmap", icon: Route, run: () => navigate("Roadmaps") },
    {
      label: "Ask MetaNotes",
      icon: Sparkles,
      run: () => navigate("MetaNotes AI"),
    },
  ];
  const notifications = forKind(entries, "notification").sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
  const unread = notifications.filter((n) => n.status !== "done");
  const seeDate = (day: string) => {
    setPicked(day);
    navigate("Calendar");
  };
  const props = { entries, today, create, edit };
  const content: Record<string, ReactNode> = {
    Today: (
      <Today
        entries={entries}
        today={today}
        date={date}
        name={displayName}
        select={setPicked}
        create={create}
        edit={edit}
        toggle={(e) => void toggle(e)}
        reorder={(id, e) => void reorder(id, e)}
        open={navigate}
        focus={() => setOverlay("focus")}
        context={context}
      />
    ),
    Calendar: (
      <Calendar
        {...props}
        timeZone={timezone}
        date={date}
        select={setPicked}
        move={(id, newDate) => {
          const e = entries.find((x) => x.id === id && x.kind === "task");
          if (e) void save({ ...e, date: newDate });
        }}
      />
    ),
    Activity: <Activities {...props} select={seeDate} />,
    Notes: (
      <Notes
        {...props}
        selected={selected}
        select={choose}
        save={save}
        demo={demo}
        recoveryScope={recoveryScope}
        today={today}
      />
    ),
    Whiteboard: <Whiteboard entries={entries} save={save} scope={recoveryScope} />,
    Roadmaps: (
      <Roadmaps
        {...props}
        selected={selected}
        select={choose}
        save={save}
        demo={demo}
        notify={notify}
        openNote={(id) => navigate("Notes", id)}
      />
    ),
    Goals: <Goals {...props} save={save} />,
    Insights: (
      <Insights
        {...props}
        select={seeDate}
        ask={(prompt, context) => {
          setSeed({ prompt, context });
          navigate("MetaNotes AI");
        }}
      />
    ),
    "MetaNotes AI": (
      <Assistant
        entries={entries}
        save={save}
        edit={edit}
        selected={selected}
        select={choose}
        demo={demo}
        seed={seed}
        onSeedUsed={() => setSeed(undefined)}
        today={today}
        autoContext={settings?.data.context ?? false}
      />
    ),
    Settings: (
      <Settings
        entries={entries}
        email={email}
        demo={demo}
        save={async (e) => {
          const result = await save(e);
          if (result && e.kind === "settings") setSiteTheme(e.data.theme ?? "dark");
          return result;
        }}
        edit={edit}
        create={create}
        notify={notify}
      />
    ),
  };
  return (
    <div
      className={"workspace " + (collapsed ? "sidebar-collapsed" : "")}
      data-page={page}
      data-accent={settings?.data.accent ?? "Violet"}
      data-density={settings?.data.density ?? "Comfortable"}
      data-reduce={settings?.data.reduceMotion ? "yes" : "no"}
    >
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <div className="sidebar-top">
          <button className="brand" aria-label="MetaNotes home" onClick={() => navigate("Today")}>
            <span className="brand-mark">
              <MetaMark size={22} />
            </span>
            <span>MetaNotes</span>
          </button>
          <IconButton
            label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeftClose size={17} />
          </IconButton>
        </div>
        <button className="quick-create" aria-label="Quick create" onClick={() => setOverlay("create")}>
          <Plus size={19} />
          <span>Quick create</span>
          <kbd>+</kbd>
        </button>
        <button className="side-search" aria-label="Search anything" onClick={() => setOverlay("search")}>
          <Search size={17} />
          <span>Search anything</span>
          <kbd>Ctrl K</kbd>
        </button>
        <div className="nav-section">
          <span className="nav-label">WORKSPACE</span>
          {nav.slice(0, 8).map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={"nav-link " + (page === label ? "active" : "")}
              title={label}
              aria-current={page === label ? "page" : undefined}
              onClick={() => navigate(label)}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="nav-section tools-nav">
          <span className="nav-label">PREFERENCES</span>
          {nav.slice(8).map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={"nav-link " + (page === label ? "active" : "")}
              title={label}
              aria-current={page === label ? "page" : undefined}
              onClick={() => navigate(label)}
            >
              <Icon size={19} />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <div className="sidebar-bottom">
          <button type="button" className="nav-link help-link" onClick={() => setOverlay("about")}>
            <CircleHelp size={18} />
            <span>About MetaNotes</span>
          </button>
          <button className="profile" onClick={() => setOverlay("profile")}>
            <span className="avatar">
              {(displayName || "M").slice(0, 2).toUpperCase()}
            </span>
            <span className="profile-copy">
              <strong>{displayName || "My workspace"}</strong>
              <small>{demo ? "Demo workspace" : "Personal workspace"}</small>
            </span>
            <ChevronsUpDown size={15} />
          </button>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="slash">/</span>
            <strong>{page}</strong>
            {demo && <span className="demo-badge">Demo</span>}
          </div>
          <div className="inline top-actions">
            {page === "Today" && date !== today && (
              <button
                className="button small"
                onClick={() => setPicked(undefined)}
              >
                <CalendarDays size={15} /> Go to today
              </button>
            )}
            <button
              className="icon-button theme-control"
              type="button"
              aria-label="Toggle theme"
              onClick={(event) => {
                const bounds = event.currentTarget.getBoundingClientRect();
                changeTheme(
                  event.detail
                    ? { x: event.clientX, y: event.clientY }
                    : {
                        x: bounds.x + bounds.width / 2,
                        y: bounds.y + bounds.height / 2,
                      },
                );
              }}
            >
              {appliedTheme === "light" ? (
                <Moon size={17} />
              ) : (
                <Sun size={17} />
              )}
            </button>
            <IconButton
              label={
                unread.length
                  ? unread.length + " unread notifications"
                  : "Notifications"
              }
              onClick={() => setOverlay("notifications")}
            >
              <Bell size={18} />
              {unread.length > 0 && <i className="unread-dot" />}
            </IconButton>
            {page === "Today" && (
              <IconButton
                label={context ? "Hide daily context" : "Show daily context"}
                onClick={() => setContext(!context)}
              >
                <PanelRight size={17} />
              </IconButton>
            )}
            <button
              className="icon-button mobile-menu"
              aria-label="Open navigation"
              onClick={() => setOverlay("nav")}
            >
              <Menu size={20} />
            </button>
          </div>
        </header>
        <main id="main-content" className="main-content" tabIndex={-1}>
          {loading || !clock ? (
            <WorkspaceLoader label={demo ? "Opening the demo" : undefined} />
          ) : loadError ? (
            <div className="panel">
              <Empty
                action="Reload workspace"
                onClick={() => location.reload()}
              >
                {loadError}
              </Empty>
            </div>
          ) : (
            content[page]
          )}
        </main>
      </div>
      <nav className="mobile-bottom" aria-label="Mobile navigation">
        {nav
          .filter((n) =>
            ["Today", "Calendar", "Notes", "MetaNotes AI"].includes(n.label),
          )
          .flatMap(({ label, icon: Icon }) => [
            ...(label === "Notes"
              ? [
                  <button
                    key="create"
                    className="mobile-create"
                    onClick={() => setOverlay("create")}
                  >
                    <Plus size={21} />
                    <span>Create</span>
                  </button>,
                ]
              : []),
            <button
              key={label}
              className={page === label ? "active" : ""}
              onClick={() => navigate(label)}
            >
              <Icon size={20} />
              <span>{label === "MetaNotes AI" ? "AI" : label}</span>
            </button>,
          ])}
      </nav>
      {overlay === "create" && (
        <Modal title="Quick create" close={() => setOverlay("")}>
          <div className="command-list">
            {quick.map(({ label, icon: Icon, run }) => (
              <button key={label} className="item-button" onClick={run}>
                <Icon size={18} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {overlay === "capture" && (
        <QuickCapture
          save={save}
          close={() => setOverlay("")}
          open={(id) => navigate("Notes", id)}
        />
      )}
      {overlay === "search" && (
        <Palette
          demo={demo}
          entries={entries}
          actions={[
            ...quick
              .map((a) => ({ ...a, run: a.run }))
              .filter((a) => a.label !== "Start focus session"),
            ...nav.map((n) => ({
              label: "Open " + n.label,
              run: () => navigate(n.label),
            })),
            { label: "Toggle theme", run: changeTheme },
            {
              label: "Start focus session",
              run: () => queueMicrotask(() => setOverlay("focus")),
            },
          ]}
          open={openResult}
          close={() => setOverlay("")}
        />
      )}
      {overlay === "focus" && (
        <Focus
          close={() => setOverlay("")}
          scope={recoveryScope}
          entries={entries}
          today={today}
          timeZone={timezone}
          defaultMinutes={settings?.data.focusMinutes ?? 25}
          save={save}
          create={create}
        />
      )}
      {overlay === "nav" && (
        <Modal title="Workspace navigation" close={() => setOverlay("")}>
          <div className="command-list">
            {nav.map(({ label, icon: Icon }) => (
              <button
                className="item-button"
                key={label}
                onClick={() => navigate(label)}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
            <button
              className="item-button"
              onClick={() => setOverlay("search")}
            >
              <Search size={18} /> Search workspace
            </button>
            <button type="button" className="item-button" onClick={() => setOverlay("profile")}>
              <ChevronsUpDown size={18} /> Workspace account
            </button>
          </div>
        </Modal>
      )}
      {overlay === "profile" && (
        <Modal
          title={displayName || "Your workspace"}
          close={() => setOverlay("")}
        >
          <div className="form-stack">
            {demo ? (
              <Link href="/auth?mode=signup" className="button primary">
                Create your account
              </Link>
            ) : (
              <p>{email}</p>
            )}
            <button className="button" onClick={() => navigate("Settings")}>
              Open settings
            </button>
            <button type="button" className="button" onClick={() => setOverlay("about")}>
              About MetaNotes
            </button>
            {!demo && (
              <>
                <button type="button" className="button" disabled={loggingOut} onClick={() => void logout()}>
                  <LogOut size={16} /> {loggingOut ? "Logging out…" : "Log out"}
                </button>
                {logoutError && <p role="alert">{logoutError}</p>}
              </>
            )}
          </div>
        </Modal>
      )}
      {overlay === "about" && (
        <Modal title="About MetaNotes" close={() => setOverlay("")}>
          <div className="form-stack">
            <p>MetaNotes is a personal workspace for writing notes, planning your day, and tracking what you finish.</p>
            <p className="muted">Use roadmaps to break a learning goal into milestones, or a whiteboard to sketch ideas before turning them into tasks.</p>
            <Link href="/developer" target="_blank" rel="noopener" className="button">Meet the developer</Link>
            <button type="button" className="button" onClick={() => setOverlay("")}>
              Back to workspace
            </button>
          </div>
        </Modal>
      )}
      {overlay === "notifications" && (
        <Modal title="Notifications" close={() => setOverlay("")}>
          {notifications.length ? (
            <div className="form-stack">
              <button
                className="button small"
                disabled={!unread.length}
                onClick={async () => {
                  for (const item of unread)
                    await save({ ...item, status: "done" }, true);
                }}
              >
                Mark all as read
              </button>
              {notifications.map((n) => (
                <button
                  className="item-button"
                  key={n.id}
                  onClick={() => {
                    if (n.status !== "done")
                      void save({ ...n, status: "done" }, true);
                    if (n.date) seeDate(n.date);
                  }}
                >
                  <Bell size={17} />
                  <span>
                    {n.title}
                    <small>{n.description}</small>
                  </span>
                  {n.status !== "done" && <i className="unread-dot" />}
                </button>
              ))}
            </div>
          ) : (
            <Empty>You’re all caught up.</Empty>
          )}
        </Modal>
      )}
      {draft && (
        <RecordForm
          key={draft.id ?? draft.kind}
          draft={draft}
          day={date}
          entries={entries}
          demo={demo}
          close={() => setDraft(null)}
          save={saveForm}
          remove={remove}
          notify={notify}
          logTask={create}
        />
      )}
      {!demo && !loading && !loadError && !settings && !notice && (
        <Modal
          title="Make MetaNotes yours"
          close={() => {
            void save(
              makeEntry("settings", "My workspace", {
                data: { onboarded: true },
              }),
            );
          }}
        >
          <Preferences onboarding save={save} />
        </Modal>
      )}
      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
          <IconButton label="Dismiss notification" onClick={() => notify("")}>
            <X size={16} />
          </IconButton>
        </div>
      )}
    </div>
  );
}

