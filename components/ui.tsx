"use client";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import {
  ArrowUpRight,
  X,
  Plus,
  ChevronLeft,
  ChevronRight,
  Check,
  Circle,
  BookOpen,
  Briefcase,
  Code2,
  Heart,
  Dumbbell,
  FlaskConical,
  Book,
  FolderKanban,
  CalendarDays,
} from "lucide-react";
import {
  categories,
  displayDay,
  duration,
  onDay,
  shiftDay,
  type Entry,
} from "@/lib/model";
export function IconButton({
  label,
  children,
  onClick,
  disabled,
}: {
  label: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="icon-button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
export function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    dialog
      ?.querySelector<HTMLElement>(
        "[data-initial-focus], input:not([type=hidden]), textarea",
      )
      ?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={"modal " + (wide ? "wide" : "")}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="modal-inner">
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <IconButton label="Close dialog" onClick={close}>
            <X size={19} />
          </IconButton>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function PanelHead({
  icon,
  title,
  action,
  onClick,
}: {
  icon?: ReactNode;
  title: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="panel-head">
      <h2>
        {icon}
        {title}
      </h2>
      {action && onClick && (
        <button className="quiet-button" onClick={onClick}>
          {action}
          <ArrowUpRight size={14} />
        </button>
      )}
    </div>
  );
}
export function Empty({
  children,
  action,
  onClick,
}: {
  children: ReactNode;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="empty">
      <Circle size={17} />
      <p>{children}</p>
      {action && onClick && (
        <button className="button small" onClick={onClick}>
          <Plus size={15} />
          {action}
        </button>
      )}
    </div>
  );
}
const categoryIcons = [
  Briefcase,
  BookOpen,
  Heart,
  Code2,
  Dumbbell,
  FlaskConical,
  Book,
  FolderKanban,
];
export function CategoryIcon({
  category,
  size = 17,
}: {
  category: string;
  size?: number;
}) {
  const index = categories.indexOf(category);
  const Icon = categoryIcons[index] ?? Circle;
  return (
    <span className={"category-icon cat-" + (Math.max(0, index) % 5)}>
      <Icon size={size} />
    </span>
  );
}
export function Category({ name }: { name: string }) {
  return name ? (
    <span className={"pill cat-" + (Math.max(0, categories.indexOf(name)) % 5)}>
      {name}
    </span>
  ) : null;
}
export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: value + "%" }} />
    </div>
  );
}
export function TaskRow({
  entry,
  toggle,
  open,
  source,
  draggable,
  drop,
}: {
  entry: Entry;
  toggle: () => void;
  open: () => void;
  source?: { title: string; open: () => void };
  draggable?: boolean;
  drop?: (id: string) => void;
}) {
  return (
    <div
      className="task-row"
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", entry.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={(e) => {
        if (drop) e.preventDefault();
      }}
      onDrop={(e) => {
        e.preventDefault();
        drop?.(e.dataTransfer.getData("text/plain"));
      }}
    >
      <button
        type="button"
        className={"check " + (entry.status === "done" ? "checked" : "")}
        role="checkbox"
        aria-checked={entry.status === "done"}
        aria-label={entry.title}
        onClick={toggle}
      >
        {entry.status === "done" && <Check size={13} strokeWidth={2.8} />}
      </button>
      <button
        className={
          "text-button task-title " +
          (entry.status === "done" ? "completed" : "")
        }
        onClick={open}
      >
        {entry.title}
      </button>
      {source && (
        <button type="button" className="button small task-source" title={source.title} aria-label={`Open source note: ${source.title}`} onClick={source.open}>
          Source note
        </button>
      )}
      <Category name={entry.category} />
      {entry.minutes > 0 && (
        <span className="task-time muted">{duration(entry.minutes)}</span>
      )}
      {entry.priority === "High" && (
        <span
          className="priority-dot"
          title="High priority"
          aria-label="High priority"
        />
      )}
    </div>
  );
}
export function Timeline({
  entries,
  open,
}: {
  entries: Entry[];
  open: (entry: Entry) => void;
}) {
  if (!entries.length) return <Empty>Nothing logged for this period.</Empty>;
  return (
    <div className="timeline">
      {entries.map((entry) => (
        <button
          className="timeline-row"
          key={entry.id}
          onClick={() => open(entry)}
        >
          <CategoryIcon category={entry.category} />
          <span>
            <strong>{entry.title}</strong>
            <small>
              {[entry.category, entry.date && displayDay(entry.date)]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </span>
          <small>
            {[entry.time, entry.minutes ? duration(entry.minutes) : null]
              .filter(Boolean)
              .join(" · ")}
          </small>
        </button>
      ))}
    </div>
  );
}
export function Week({
  today,
  selected,
  entries,
  change,
}: {
  today: string;
  selected: string;
  entries: Entry[];
  change: (date: string) => void;
}) {
  const monday = shiftDay(
    selected,
    -((new Date(selected + "T12:00:00").getDay() + 6) % 7),
  );
  return (
    <section className="panel week-panel">
      <div className="panel-head">
        <h2>
          <CalendarDays size={17} /> This week
        </h2>
        <div className="inline tight">
          <IconButton
            label="Previous week"
            onClick={() => change(shiftDay(selected, -7))}
          >
            <ChevronLeft size={16} />
          </IconButton>
          <IconButton
            label="Next week"
            onClick={() => change(shiftDay(selected, 7))}
          >
            <ChevronRight size={16} />
          </IconButton>
        </div>
      </div>
      <div className="week-grid">
        {Array.from({ length: 7 }, (_, i) => shiftDay(monday, i)).map(
          (date) => (
            <button
              key={date}
              className={selected === date ? "selected" : ""}
              aria-label={displayDay(date, { dateStyle: "full" })}
              aria-current={date === today ? "date" : undefined}
              onClick={() => change(date)}
            >
              <span>{displayDay(date, { weekday: "short" }).slice(0, 2)}</span>
              <b>{Number(date.slice(-2))}</b>
              <i
                className={
                  onDay(entries, date).some((e) => e.kind === "activity")
                    ? "has-data"
                    : ""
                }
              />
            </button>
          ),
        )}
      </div>
    </section>
  );
}
export async function jsonRequest(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "The request failed. Please try again.");
  }
  return response.status === 204 ? null : response.json();
}
export function post(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}
export function download(filename: string, data: string, mime = "text/plain") {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
