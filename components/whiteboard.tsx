"use client";

import { useEffect, useEffectEvent, useRef, useState, type PointerEvent, type RefObject } from "react";
import {
  ArrowUpRight, Circle, Eraser, Hand, Maximize, Minimize, Minus, MousePointer2,
  PenLine, Plus, Redo2, Save, Square, StickyNote, Trash2, Type, Undo2,
} from "lucide-react";
import { makeEntry, whiteboardSchema, type Entry } from "@/lib/model";
import { download } from "./ui";

type Board = NonNullable<Entry["data"]["whiteboard"]>;
type Note = Board["notes"][number];
type Stroke = Board["strokes"][number];
type Point = Stroke["points"][number];
type Tool = "select" | "pan" | "pen" | "arrow" | "eraser";
type Gesture =
  | { type: "pan"; pointer: number; origin: Point; offset: Point }
  | { type: "move"; pointer: number; origin: Point; note: Note }
  | { type: "stroke"; pointer: number; line: Stroke };

const WIDTH = 2800;
const HEIGHT = 1800;
const EMPTY: Board = { notes: [], strokes: [] };
const tools = [
  { id: "select", label: "Select and move", icon: MousePointer2 },
  { id: "pan", label: "Pan canvas", icon: Hand },
  { id: "pen", label: "Freehand pen", icon: PenLine },
  { id: "arrow", label: "Draw connector", icon: ArrowUpRight },
  { id: "eraser", label: "Erase stroke", icon: Eraser },
] as const;
const position = (note: Note, index: number): Point => [
  note.x ?? 40 + (index % 5) * 184,
  note.y ?? 40 + Math.floor(index / 5) * 158,
];
const clamp = (n: number, low: number, high: number) => Math.round(Math.min(high, Math.max(low, n)));

type SaveEntry = (entry: Entry, quiet?: boolean) => Promise<boolean>;

function fromStorage(key: string): unknown {
  try { return JSON.parse(localStorage.getItem(key) ?? "null"); }
  catch { return null; }
}

function toStorage(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export default function Whiteboard({ entries, save, scope }: { entries: Entry[]; save: SaveEntry; scope: string }) {
  const boards = entries.filter((row) => row.status === "active" && row.data.whiteboard)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const preference = `metanotes.board.${scope}.last`;
  const [selected, setSelected] = useState(() => fromStorage(preference));
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const flushRef = useRef<(() => Promise<boolean>) | null>(null);
  const entry = boards.find((board) => board.id === selected) ?? boards[0];

  async function open(id: string) {
    if (id === entry?.id) return;
    if (flushRef.current && !(await flushRef.current())) {
      setError("Save the current board before switching.");
      return;
    }
    setError("");
    setSelected(id);
    toStorage(preference, id);
  }

  async function createBoard() {
    if (adding || (flushRef.current && !(await flushRef.current()))) return;
    setAdding(true);
    setError("");
    try {
      const record = makeEntry("note", name.trim() || "Whiteboard " + (boards.length + 1), { data: { whiteboard: EMPTY } });
      if (await save(record, true)) {
        setName("");
        setSelected(record.id);
        toStorage(preference, record.id);
      } else setError("Could not create the board.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <>
      <div className="board-switcher">
        {entry && <label>Board <select aria-label="Board" value={entry.id} onChange={(event) => void open(event.target.value)}>
          {boards.map((board) => <option key={board.id} value={board.id}>{board.title}</option>)}
        </select></label>}
        <form className="inline wrap" onSubmit={(event) => { event.preventDefault(); void createBoard(); }}>
          <input aria-label="New board name" value={name} onChange={(event) => setName(event.target.value)} maxLength={200} placeholder="New board name" />
          <button type="submit" className="button" disabled={adding}><Plus size={16} /> New board</button>
        </form>
        {error && <span role="alert">{error}</span>}
      </div>
      {entry ? <BoardCanvas key={entry.id} entry={entry} save={save} scope={scope} flushRef={flushRef} /> :
        <div className="panel board-start"><h1>Whiteboard</h1><p>Create a board to sketch, collect ideas, or plan a project.</p></div>}
    </>
  );
}

function BoardCanvas({ entry, save, scope, flushRef }: {
  entry: Entry; save: SaveEntry; scope: string;
  flushRef: RefObject<(() => Promise<boolean>) | null>;
}) {
  const cacheKey = `metanotes.board.${scope}.${entry.id}`;
  const [draft, setDraft] = useState<Board | null>(() => {
    const result = whiteboardSchema.safeParse(fromStorage(cacheKey));
    return result.success ? result.data : null;
  });
  const workingCopy = useRef(draft);
  const [camera] = useState(() => {
    const value = fromStorage(cacheKey + ".camera") as { zoom?: number; offset?: Point } | null;
    const zoom = typeof value?.zoom === "number" && value.zoom >= .1 && value.zoom <= 2.5 ? value.zoom : 1;
    const offset = Array.isArray(value?.offset) && value.offset.length === 2 && value.offset.every(Number.isFinite) ? value.offset : [16, 16] as Point;
    return { zoom, offset };
  });
  const [past, setPast] = useState<Board[]>([]);
  const [future, setFuture] = useState<Board[]>([]);
  const [tool, setTool] = useState<Tool>("select");
  const [ink, setInk] = useState("#5966a0");
  const [paper, setPaper] = useState("#ffdf82");
  const [weight, setWeight] = useState(3);
  const [zoom, setZoom] = useState(camera.zoom);
  const [offset, setOffset] = useState<Point>(camera.offset);
  const [expanded, setExpanded] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [selected, setSelected] = useState("");
  const [preview, setPreview] = useState<Gesture | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const canvas = useRef<HTMLDivElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const active = useRef<Gesture | null>(null);
  const saving = useRef(false);
  const editSession = useRef("");
  const failedSnapshot = useRef<Board | null>(null);
  const board = draft ?? entry.data.whiteboard ?? EMPTY;

  function store(next: Board) {
    workingCopy.current = next;
    toStorage(cacheKey, next);
    setDraft(next);
  }

  useEffect(() => {
    const timer = setTimeout(() => toStorage(cacheKey + ".camera", { zoom, offset }), 180);
    return () => clearTimeout(timer);
  }, [cacheKey, offset, zoom]);

  useEffect(() => {
    if (!expanded) return;
    const exit = (event: KeyboardEvent) => { if (event.key === "Escape") setExpanded(false); };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, [expanded]);

  function commit(next: Board, recordHistory = true) {
    if (!whiteboardSchema.safeParse(next).success || JSON.stringify(next).length > 230_000) {
      setMessage("Board storage is full. Export a copy and remove some items to keep editing.");
      return;
    }
    if (recordHistory) setPast((items) => [...items.slice(-24), board]);
    setFuture([]);
    store(next);
    setMessage("");
  }

  function undo() {
    if (!past.length || saving.current) return;
    setFuture([board, ...future]);
    store(past.at(-1)!);
    setPast(past.slice(0, -1));
    setMessage("");
  }

  function redo() {
    if (!future.length || saving.current) return;
    setPast([...past, board]);
    store(future[0]);
    setFuture(future.slice(1));
    setMessage("");
  }

  function changeNote(id: string, fields: Partial<Note>, recordHistory = true) {
    const note = board.notes.find((item) => item.id === id);
    if (!note || Object.entries(fields).every(([key, value]) => note[key as keyof Note] === value)) return;
    commit({ ...board, notes: board.notes.map((item) => item.id === id ? { ...item, ...fields } : item) }, recordHistory);
  }

  function add(kind: Note["kind"], text = "") {
    const rect = canvas.current?.getBoundingClientRect();
    const x = clamp(((rect?.width ?? 600) * .42 - offset[0]) / zoom - 70, 0, WIDTH - 200);
    const y = clamp(((rect?.height ?? 480) * .35 - offset[1]) / zoom - 40, 0, HEIGHT - 160);
    const id = crypto.randomUUID();
    const occupied = board.notes.map(position);
    const choices: Point[] = [];
    for (let row = 0; row < 5; row++) {
      for (const column of [0, 1, -1, 2, -2]) {
        choices.push([
          clamp(x + column * 184, 0, WIDTH - 200),
          clamp(y + row * 156, 0, HEIGHT - 160),
        ]);
      }
    }
    const [left, top] = choices.find(([left, top]) =>
      occupied.every(([existingX, existingY]) =>
        Math.abs(left - existingX) >= 172 || Math.abs(top - existingY) >= 148,
      ),
    ) ?? [x, y];
    commit({ ...board, notes: [...board.notes, { id, kind, text, color: paper, x: left, y: top }] });
    setSelected(id);
    setTool("select");
  }

  function applyTemplate(labels: string[]) {
    const colors = ["#ffdf82", "#c8dfec", "#e1d1ee", "#cce4cd"];
    const startX = clamp((60 - offset[0]) / zoom, 0, WIDTH - 420);
    const startY = clamp((48 - offset[1]) / zoom, 0, HEIGHT - 460);
    const items = labels.map((text, i) => ({
      id: crypto.randomUUID(), text, color: colors[i % colors.length],
      x: startX + i % 2 * 196, y: startY + Math.floor(i / 2) * 176,
    }));
    commit({ ...board, notes: [...board.notes, ...items] });
    setTemplates(false);
  }

  function coord(event: PointerEvent<HTMLDivElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    return [
      clamp((event.clientX - rect.left - offset[0]) / zoom, 0, WIDTH),
      clamp((event.clientY - rect.top - offset[1]) / zoom, 0, HEIGHT),
    ];
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (saving.current || active.current || event.button > 1) return;
    const target = event.target as Element;
    if (target.closest("textarea, input, button:not(.board-grip)")) return;
    if (tool === "eraser" && event.button === 0) {
      const line = target.closest("[data-line-index]")?.getAttribute("data-line-index");
      if (line !== undefined && line !== null) commit({ ...board, strokes: board.strokes.filter((_, index) => index !== Number(line)) });
      return;
    }
    const note = board.notes.find((item) => item.id === target.closest<HTMLElement>("[data-board-note]")?.dataset.boardNote);
    let gesture: Gesture;
    if (tool === "pan" || event.button === 1) {
      gesture = { type: "pan", pointer: event.pointerId, origin: [event.clientX, event.clientY], offset };
    } else if (tool === "pen" || tool === "arrow") {
      gesture = { type: "stroke", pointer: event.pointerId, line: { color: ink, width: weight, arrow: tool === "arrow", points: [coord(event)] } };
    } else if (note) {
      const [x, y] = position(note, board.notes.indexOf(note));
      gesture = { type: "move", pointer: event.pointerId, origin: coord(event), note: { ...note, x, y } };
      setSelected(note.id);
    } else {
      setSelected("");
      return;
    }
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = gesture;
    setPreview(gesture);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const gesture = active.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    if (gesture.type === "pan") {
      setOffset([gesture.offset[0] + event.clientX - gesture.origin[0], gesture.offset[1] + event.clientY - gesture.origin[1]]);
      return;
    }
    const point = coord(event);
    if (gesture.type === "stroke") {
      const points = gesture.line.points;
      const last = points.at(-1)!;
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) < 2) return;
      const next = gesture.line.arrow ? [points[0], point] : points.length < 280 ? [...points, point] : [...points.slice(0, -1), point];
      active.current = { ...gesture, line: { ...gesture.line, points: next } };
    }
    setPreview(active.current && gesture.type === "move"
      ? { ...gesture, note: {
        ...gesture.note,
        x: clamp((gesture.note.x ?? 0) + point[0] - gesture.origin[0], 0, WIDTH - 200),
        y: clamp((gesture.note.y ?? 0) + point[1] - gesture.origin[1], 0, HEIGHT - 160),
      } }
      : active.current);
  }

  function finish(event: PointerEvent<HTMLDivElement>, canceled = false) {
    const gesture = active.current;
    if (!gesture || gesture.pointer !== event.pointerId) return;
    active.current = null;
    setPreview(null);
    if (canceled) return;
    if (gesture.type === "stroke") {
      if (!gesture.line.arrow || gesture.line.points.length > 1) commit({ ...board, strokes: [...board.strokes, gesture.line] });
    } else if (gesture.type === "move") {
      const [x, y] = coord(event);
      if (Math.hypot(x - gesture.origin[0], y - gesture.origin[1]) < 2) return;
      changeNote(gesture.note.id, {
        x: clamp((gesture.note.x ?? 0) + x - gesture.origin[0], 0, WIDTH - 200),
        y: clamp((gesture.note.y ?? 0) + y - gesture.origin[1], 0, HEIGHT - 160),
      });
    }
  }

  function zoomBy(factor: number) {
    const next = Math.min(2.5, Math.max(.1, zoom * factor));
    const centerX = (canvas.current?.clientWidth ?? 0) / 2;
    const centerY = (canvas.current?.clientHeight ?? 0) / 2;
    const ratio = next / zoom;
    setOffset([centerX - (centerX - offset[0]) * ratio, centerY - (centerY - offset[1]) * ratio]);
    setZoom(next);
  }

  function fit() {
    const viewport = canvas.current;
    if (!viewport) return;
    const XY = board.notes.map((note, i) => ({ position: position(note, i), dimensions: [164, 144] }));
    for (const line of board.strokes) for (const point of line.points) XY.push({ position: point, dimensions: [8, 8] });
    if (!XY.length) { setZoom(1); setOffset([16, 16]); return; }
    const left = Math.min(...XY.map((item) => item.position[0]));
    const top = Math.min(...XY.map((item) => item.position[1]));
    const right = Math.max(...XY.map((item) => item.position[0] + item.dimensions[0]));
    const bottom = Math.max(...XY.map((item) => item.position[1] + item.dimensions[1]));
    const next = Math.max(.1, Math.min(1.3, (viewport.clientWidth - 48) / (right - left), (viewport.clientHeight - 48) / (bottom - top)));
    setZoom(next);
    setOffset([Math.round((viewport.clientWidth - (right + left) * next) / 2), Math.round((viewport.clientHeight - (bottom + top) * next) / 2)]);
  }

  async function saveBoard(): Promise<boolean> {
    const snapshot = workingCopy.current;
    if (!snapshot) return true;
    if (saving.current || active.current) return false;
    saving.current = true;
    setBusy(true);
    try {
      if (await save({ ...entry, data: { ...entry.data, whiteboard: snapshot } }, true)) {
        if (workingCopy.current === snapshot) {
          workingCopy.current = null;
          toStorage(cacheKey, null);
          setDraft(null);
        }
        setMessage("Board saved");
        return true;
      }
      failedSnapshot.current = snapshot;
      setMessage("Save failed. Changes are kept on this device.");
      return false;
    } catch {
      failedSnapshot.current = snapshot;
      setMessage("Save failed. Changes are kept on this device.");
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const autosave = useEffectEvent(() => { void saveBoard(); });
  useEffect(() => {
    if (!draft || draft === failedSnapshot.current || busy || preview) return;
    const timer = setTimeout(autosave, 850);
    return () => clearTimeout(timer);
  }, [draft, busy, preview]);

  useEffect(() => {
    flushRef.current = saveBoard;
    return () => { flushRef.current = null; };
  });

  async function importBoard(file: File) {
    try {
      if (file.size > 240_000) throw new Error();
      const next = whiteboardSchema.parse(JSON.parse(await file.text()));
      if (draft || board.notes.length || board.strokes.length) {
        commit({ notes: [...board.notes, ...next.notes.map((note) => ({ ...note, id: crypto.randomUUID() }))], strokes: [...board.strokes, ...next.strokes] });
      } else commit(next);
    } catch {
      setMessage("Choose a valid MetaNotes whiteboard JSON file under 240 KB.");
    }
  }

  const remove = () => {
    if (!selected) return;
    commit({ ...board, notes: board.notes.filter((note) => note.id !== selected) });
    setSelected("");
  };

  return (
    <section className={"whiteboard" + (expanded ? " board-expanded" : "")}>
      <div className="board-heading">
        <h1>{entry.title}</h1>
        <span className="muted" role="status">{message || (draft ? "Unsaved changes" : "")}</span>
        <div className="inline wrap">
          <button type="button" className="button" onClick={() => setTemplates(!templates)} aria-expanded={templates}>Templates</button>
          <button type="button" className="button" onClick={() => setExpanded(!expanded)} aria-label={expanded ? "Exit full screen" : "Full screen"}>{expanded ? <Minimize size={17} /> : <Maximize size={17} />}</button>
          <button type="button" className="button primary" disabled={!draft || busy} onClick={() => void saveBoard()}><Save size={16} /> {busy ? "Saving…" : "Save board"}</button>
        </div>
      </div>
      <div className="board-toolbox">
        <div className="board-tool-group" role="group" aria-label="Canvas tools">
          {tools.map(({ id, label, icon: Icon }) => <button type="button" className="icon-button" title={label} aria-label={label} aria-pressed={tool === id} key={id} onClick={() => setTool(id)}><Icon size={18} /></button>)}
        </div>
        <div className="board-tool-group" role="group" aria-label="Add objects">
          <button type="button" className="icon-button" title="Add sticky note" aria-label="Add sticky note" disabled={busy} onClick={() => add(undefined)}><StickyNote size={18} /></button>
          <button type="button" className="icon-button" title="Add text" aria-label="Add text" disabled={busy} onClick={() => add("text")}><Type size={18} /></button>
          <button type="button" className="icon-button" title="Add rectangle" aria-label="Add rectangle" disabled={busy} onClick={() => add("rectangle")}><Square size={18} /></button>
          <button type="button" className="icon-button" title="Add ellipse" aria-label="Add ellipse" disabled={busy} onClick={() => add("ellipse")}><Circle size={18} /></button>
        </div>
        <div className="board-tool-group" role="group" aria-label="Colors and weight">
          <label>Sticky <input type="color" value={paper} onChange={(event) => setPaper(event.target.value)} /></label>
          <label>Ink <input type="color" value={ink} onChange={(event) => setInk(event.target.value)} /></label>
          <label>Width <select value={weight} onChange={(event) => setWeight(Number(event.target.value))}><option value={2}>2</option><option value={3}>3</option><option value={6}>6</option><option value={12}>12</option></select></label>
        </div>
        <div className="board-tool-group" role="group" aria-label="Edit history">
          <button type="button" className="icon-button" title="Undo" aria-label="Undo" disabled={!past.length || busy} onClick={undo}><Undo2 size={18} /></button>
          <button type="button" className="icon-button" title="Redo" aria-label="Redo" disabled={!future.length || busy} onClick={redo}><Redo2 size={18} /></button>
          <button type="button" className="icon-button" title="Remove selected object" aria-label="Remove selected object" disabled={!selected || busy} onClick={remove}><Trash2 size={18} /></button>
        </div>
      </div>
      <div className="board-shell">
        {templates && (
          <aside className="board-templates" aria-label="Whiteboard templates">
            <h2>Start with a template</h2>
            <button type="button" className="button" onClick={() => applyTemplate(["Do first", "Schedule", "Delegate", "Drop"])}>Priority matrix</button>
            <button type="button" className="button" onClick={() => applyTemplate(["What worked", "What to change", "What we learned", "Next actions"])}>Retrospective</button>
            <button type="button" className="button" onClick={() => applyTemplate(["What I know", "What I need to learn", "Practice", "Next milestone"])}>Learning map</button>
          </aside>
        )}
        <div ref={canvas} className="board-viewport" data-tool={tool} aria-label="Whiteboard canvas" tabIndex={0}
          onDragStart={(event) => event.preventDefault()} onPointerDown={begin} onPointerMove={move} onPointerUp={finish} onPointerCancel={(event) => finish(event, true)} onLostPointerCapture={(event) => finish(event, true)}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
              event.preventDefault(); if (event.shiftKey) redo(); else undo();
            }
            if (event.key === "Delete") remove();
            const note = board.notes.find((item) => item.id === selected);
            const direction = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[event.key];
            if (direction) {
              event.preventDefault();
              if (!note) { setOffset([offset[0] - direction[0] * 3, offset[1] - direction[1] * 3]); return; }
              const [x, y] = position(note, board.notes.indexOf(note));
              changeNote(note.id, { x: clamp(x + direction[0], 0, 2600), y: clamp(y + direction[1], 0, 1640) });
            }
          }}>
          <div className="board-world" style={{ width: WIDTH, height: HEIGHT, transform: `translate(${offset[0]}px, ${offset[1]}px) scale(${zoom})` }}>
            <svg className="board-lines" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
              {[...board.strokes, ...(preview?.type === "stroke" ? [preview.line] : [])].map((line, index) => {
                const last = line.points.at(-1)!;
                const before = line.points.at(-2) ?? last;
                const angle = Math.atan2(last[1] - before[1], last[0] - before[0]) * 180 / Math.PI;
                return <g key={index} data-line-index={index < board.strokes.length ? index : undefined}>
                  {tool === "eraser" && line.points.length > 1 && <polyline className="board-eraser-hit" points={line.points.map((point) => point.join(",")).join(" ")} fill="none" stroke="transparent" strokeWidth={Math.max(14, line.width ?? 3)} />}
                  {line.points.length === 1 ? <circle cx={last[0]} cy={last[1]} r={(line.width ?? 3) / 2} fill={line.color} /> :
                    <polyline points={line.points.map((point) => point.join(",")).join(" ")} fill="none" stroke={line.color} strokeWidth={line.width ?? 3} strokeLinecap="round" strokeLinejoin="round" />}
                  {line.arrow && line.points.length > 1 && <path d="M-12 -6 L0 0 L-12 6" fill="none" stroke={line.color} strokeWidth={line.width ?? 3} strokeLinecap="round" strokeLinejoin="round" transform={`translate(${last.join(" ")}) rotate(${angle})`} />}
                </g>;
              })}
            </svg>
            {board.notes.map((note, index) => {
              const item = preview?.type === "move" && preview.note.id === note.id ? preview.note : note;
              const [left, top] = position(item, index);
              return <article className={`board-object ${note.id === selected ? "board-selected" : ""}`} data-board-note={note.id} data-kind={note.kind ?? "sticky"} key={note.id} style={{ left, top, "--object-color": note.color } as React.CSSProperties}>
                <button type="button" className="board-grip" aria-label={`Select board item ${index + 1}`} onClick={() => { setSelected(note.id); canvas.current?.focus({ preventScroll: true }); }} />
                <textarea aria-label={`Board item ${index + 1}`} maxLength={1000} value={note.text} placeholder={note.kind ? "Add a label" : "Write an idea"} onFocus={() => setSelected(note.id)} onBlur={() => { editSession.current = ""; }} onChange={(event) => {
                  changeNote(note.id, { text: event.target.value }, editSession.current !== note.id);
                  editSession.current = note.id;
                }} />
                {selected === note.id && <input aria-label="Selected item color" type="color" disabled={busy} value={note.color} onChange={(event) => changeNote(note.id, { color: event.target.value })} />}
              </article>;
            })}
          </div>
          {!board.notes.length && !board.strokes.length && !preview && <p className="board-empty muted">Add a sticky note, choose a template, or pick the pen and start sketching.</p>}
        </div>
        <div className="board-footer">
          <div className="inline wrap">
            <button type="button" className="button small" disabled={busy} onClick={() => upload.current?.click()}>Import JSON</button>
            <input ref={upload} hidden type="file" accept=".json,application/json" onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void importBoard(file); }} />
            <button type="button" className="button small" onClick={() => download("metanotes-whiteboard.json", JSON.stringify(board, null, 2), "application/json")}>Export JSON</button>
          </div>
          <div className="inline board-zoom">
            <button type="button" className="icon-button" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.2)}><Minus size={17} /></button>
            <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
            <button type="button" className="icon-button" aria-label="Zoom in" onClick={() => zoomBy(1.2)}><Plus size={17} /></button>
            <button type="button" className="button small" onClick={fit}>Fit board</button>
          </div>
        </div>
      </div>
    </section>
  );
}
