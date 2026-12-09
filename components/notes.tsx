"use client";
import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type JSONContent } from "@tiptap/react";
import { Markdown, MarkdownManager } from "@tiptap/markdown";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import { TaskList, TaskItem } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import {
  Bold,
  FileText,
  FolderPlus,
  Italic,
  Maximize2,
  Minimize2,
  Pin,
  Plus,
  Sparkles,
  Star,
  Undo,
} from "lucide-react";
import { makeEntry, displayDay, type Draft, type Entry } from "@/lib/model";
import { download, Empty, IconButton, Modal, post } from "./ui";

export function noteText(content: unknown): string {
  if (!content || typeof content !== "object") return "";
  const node = content as JSONContent;
  if (node.type === "text") return node.text ?? "";
  const inline = node.type === "paragraph" || node.type === "heading";
  return (node.content ?? []).map(noteText).join(inline ? "" : "\n");
}
const noteExtensions = [
  StarterKit.configure({ link: { openOnClick: false } }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit,
  Image,
];
const markdown = new MarkdownManager({ extensions: noteExtensions });

export function noteMarkdown(content: unknown): string {
  return content && typeof content === "object" ? markdown.serialize(content as JSONContent) : "";
}

const actions = [
  "Summarize note",
  "Improve writing",
  "Explain concepts",
  "Simplify content",
  "Generate study notes",
  "Extract tasks",
  "Create revision questions",
  "Draft flashcards",
  "Suggest resources",
  "Translate text",
  "Continue writing",
];
function NoteEditor({
  note,
  save,
  edit,
  demo,
  focused,
  setFocused,
  recoveryScope,
  taskFromNote,
}: {
  note: Entry;
  taskFromNote: (text: string) => void;
  save: (e: Entry, q?: boolean) => Promise<boolean>;
  edit: () => void;
  demo: boolean;
  focused: boolean;
  setFocused: (v: boolean) => void;
  recoveryScope: string;
}) {
  const initial = note.data.document as JSONContent | undefined;
  const draftKey = "metanotes.note-draft." + recoveryScope + "." + note.id;
  const [title, setTitle] = useState(note.title),
    [dirty, setDirty] = useState(false),
    [state, setState] = useState("Saved"),
    [action, setAction] = useState(""),
    [preview, setPreview] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const working = useRef(false);
  const failed = useRef<string | null>(null);
  const [retry, setRetry] = useState(0);
  const restored = useRef(false);
  const editor = useEditor({
    extensions: [...noteExtensions, Markdown],
    content: initial ?? {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: note.description
            ? [{ type: "text", text: note.description }]
            : [],
        },
      ],
    },
    immediatelyRender: false,
    onUpdate: () => {
      setDirty(true);
      setState("Unsaved changes");
    },
  });
  useEffect(() => {
    if (!editor || restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw) as {
          title: string;
          document: JSONContent;
          rev: number;
        };
        if (draft.rev === note.rev) {
          editor.commands.setContent(draft.document);
          queueMicrotask(() => {
            setTitle(draft.title);
            setDirty(true);
            setState("Recovered draft");
          });
        } else
          queueMicrotask(() =>
            setState("A draft from an earlier revision is available to export"),
          );
      }
    } catch {
      /* Workspace data can still load if browser storage is unavailable. */
    }
  }, [draftKey, editor, note.rev]);
  useEffect(() => {
    if (!editor) return;
    const listener = () => {
      if (!dirty) return;
      try {
        localStorage.setItem(
          draftKey,
          JSON.stringify({ title, document: editor.getJSON(), rev: note.rev }),
        );
      } catch {}
    };
    const update = () => listener();
    editor.on("update", update);
    listener();
    window.addEventListener("pagehide", listener);
    return () => {
      editor.off("update", update);
      window.removeEventListener("pagehide", listener);
    };
  }, [dirty, draftKey, editor, note.rev, title]);
  useEffect(() => {
    if (!dirty || !editor || !title.trim()) return;
    const timer = setTimeout(async () => {
      if (working.current) return;
      working.current = true;
      const document = editor.getJSON();
      const snapshot = JSON.stringify(document);
      const attempt = JSON.stringify([title, snapshot, note.rev]);
      if (failed.current === attempt) {
        working.current = false;
        return;
      }
      setState("Saving…");
      const success = await save(
        {
          ...note,
          title: title.trim(),
          description: noteText(document).slice(0, 24000),
          data: { ...note.data, document },
        },
        true,
      );
      if (success && JSON.stringify(editor.getJSON()) === snapshot) {
        try {
          const raw = localStorage.getItem(draftKey);
          if (raw && JSON.parse(raw).title === title) {
            localStorage.removeItem(draftKey);
            setDirty(false);
          }
        } catch {
          setDirty(false);
        }
        setState("Saved");
      } else if (!success) {
        failed.current = attempt;
        setState("Save failed · draft kept");
      }
      working.current = false;
    }, 750);
    return () => clearTimeout(timer);
  }, [dirty, draftKey, editor, note, retry, save, title]);
  async function ai() {
    setPreview("");
    setError("");
    setBusy(true);
    try {
      if (demo)
        throw new Error(
          "Sign in to a workspace with a configured AI provider to use note assistance.",
        );
      const selected = editor?.state.doc.textBetween(
        editor.state.selection.from,
        editor.state.selection.to,
        " ",
      );
      const response = await fetch(
        "/api/ai",
        post({
          mode: "note",
          prompt:
            action + (action === "Translate text" ? " into English." : ""),
          context: (selected || editor?.getText() || "").slice(0, 18000),
        }),
      );
      if (!response.ok) throw new Error((await response.json()).error);
      setPreview(await response.text());
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setBusy(false);
    }
  }
  const command = (value: string) => {
    if (!editor) return;
    const chain = editor.chain().focus();
    if (value === "Heading") chain.toggleHeading({ level: 2 }).run();
    else if (value === "Bullets") chain.toggleBulletList().run();
    else if (value === "Numbered list") chain.toggleOrderedList().run();
    else if (value === "Checklist") chain.toggleTaskList().run();
    else if (value === "Quote") chain.toggleBlockquote().run();
    else if (value === "Code block") chain.toggleCodeBlock().run();
    else if (value === "Inline code") chain.toggleCode().run();
    else if (value === "Underline") chain.toggleUnderline().run();
    else if (value === "Divider") chain.setHorizontalRule().run();
    else if (value === "Table")
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    else if (value === "Link" || value === "Image") {
      const valueUrl = prompt("Enter an HTTPS URL");
      if (!valueUrl || !valueUrl.startsWith("https://")) return;
      if (value === "Link") chain.setLink({ href: valueUrl }).run();
      else if (/^https:\/\//i.test(valueUrl))
        chain.setImage({ src: valueUrl, alt: "Note image" }).run();
    }
  };
  function makeTaskFromSelection() {
    if (!editor) return;
    const { from, to, $from } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, "\n").trim();
    const text = selectedText || $from.parent.textContent.trim();
    if (text) taskFromNote(text);
  }

  const formatting = (
    <>
      <IconButton
        label="Bold"
        onClick={() => editor?.chain().focus().toggleBold().run()}
      >
        <Bold size={16} />
      </IconButton>
      <IconButton
        label="Italic"
        onClick={() => editor?.chain().focus().toggleItalic().run()}
      >
        <Italic size={16} />
      </IconButton>
    </>
  );
  return (
    <section className={"panel note-editor " + (focused ? "focused-note" : "")}>
      <div className="between wrap">
        <div className="inline">
          <small className="muted">{state}</small>
          {state.startsWith("Save failed") && (
            <button
              className="quiet-button"
              onClick={() => {
                failed.current = null;
                setRetry((value) => value + 1);
              }}
            >
              Retry
            </button>
          )}
        </div>
        <div className="inline tight">
          <IconButton
            label={note.data.pinned ? "Unpin note" : "Pin note"}
            onClick={() =>
              void save({
                ...note,
                data: { ...note.data, pinned: !note.data.pinned },
              })
            }
          >
            <Pin size={16} fill={note.data.pinned ? "currentColor" : "none"} />
          </IconButton>
          <IconButton
            label={note.data.favorite ? "Remove favorite" : "Favorite note"}
            onClick={() =>
              void save({
                ...note,
                data: { ...note.data, favorite: !note.data.favorite },
              })
            }
          >
            <Star
              size={16}
              fill={note.data.favorite ? "currentColor" : "none"}
            />
          </IconButton>
          <IconButton
            label={focused ? "Exit note focus" : "Focus on note"}
            onClick={() => setFocused(!focused)}
          >
            {focused ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          </IconButton>
          <button className="button small" onClick={edit}>
            Details
          </button>
        </div>
      </div>
      <input
        className="note-title"
        aria-label="Note title"
        maxLength={200}
        value={title}
        placeholder="Untitled"
        onChange={(e) => {
          setTitle(e.target.value);
          setDirty(true);
          setState("Unsaved changes");
        }}
      />
      <div className="inline wrap muted note-meta">
        <span>Edited {displayDay(note.updatedAt.slice(0, 10))}</span>
        {note.tags.map((t) => (
          <span key={t} className="pill">
            {t}
          </span>
        ))}
      </div>
      <div className="editor-toolbar inline wrap">
        {formatting}
        <IconButton
          label="Undo"
          onClick={() => editor?.chain().focus().undo().run()}
        >
          <Undo size={16} />
        </IconButton>
        <select
          aria-label="Insert block"
          value=""
          onChange={(e) => command(e.target.value)}
        >
          <option value="">Insert block</option>
          {[
            "Heading",
            "Bullets",
            "Numbered list",
            "Checklist",
            "Quote",
            "Code block",
            "Inline code",
            "Underline",
            "Table",
            "Image",
            "Divider",
            "Link",
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="AI note action"
          value=""
          onChange={(e) => {
            setError("");
            setPreview("");
            setAction(e.target.value);
          }}
        >
          <option value="">Ask MetaNotes</option>
          {actions.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <button
          className="button small"
          onClick={() =>
            download(
              title + ".md",
              "# " + title + "\n\n" + (editor?.getMarkdown() ?? (initial ? noteMarkdown(initial) : note.description)),
              "text/markdown",
            )
          }
        >
          Export
        </button>
        <button className="button small" onMouseDown={(event) => event.preventDefault()} onClick={makeTaskFromSelection} disabled={!editor}>
          <Plus size={16} /> Create task from text
        </button>
        {state.includes("earlier revision") && (
          <button
            className="button small"
            onClick={() => {
              const raw = localStorage.getItem(draftKey);
              if (raw) download(title + "-draft.json", raw, "application/json");
            }}
          >
            Export recovery draft
          </button>
        )}
      </div>
      {editor && (
        <BubbleMenu editor={editor}>
          <div className="floating-format">
            {formatting}
            <button type="button" className="button small" onMouseDown={(event) => event.preventDefault()} onClick={makeTaskFromSelection}>
              <Plus size={16} /> Create task
            </button>
          </div>
        </BubbleMenu>
      )}
      <EditorContent editor={editor} />
      {action && (
        <Modal
          title={action}
          close={() => {
            if (!busy) setAction("");
          }}
        >
          <div className="form-stack">
            {preview && <div className="preview-box">{preview}</div>}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <div className="inline wrap">
              <button
                className="button"
                disabled={busy}
                onClick={() => void ai()}
              >
                <Sparkles size={16} />
                {busy
                  ? "Generating…"
                  : preview
                    ? "Regenerate"
                    : "Generate preview"}
              </button>
              {preview && (
                <>
                  <button
                    className="button primary"
                    onClick={() => {
                      const paragraphs = preview
                        .split(/\n+/)
                        .filter(Boolean)
                        .map((text) => ({
                          type: "paragraph",
                          content: [{ type: "text", text }],
                        }));
                      editor
                        ?.chain()
                        .focus("end")
                        .insertContent(paragraphs)
                        .run();
                      setAction("");
                    }}
                  >
                    Append to note
                  </button>
                  <button className="button" onClick={() => setAction("")}>
                    Reject
                  </button>
                </>
              )}
            </div>
          </div>
        </Modal>
      )}
    </section>
  );
}
export default function Notes({
  entries,
  selected,
  select,
  save,
  edit,
  create,
  demo,
  recoveryScope,
  today,
}: {
  today: string;
  entries: Entry[];
  selected?: string;
  select: (id: string) => void;
  save: (e: Entry, q?: boolean) => Promise<boolean>;
  edit: (e: Entry) => void;
  create: (d: Draft) => void;
  demo: boolean;
  recoveryScope: string;
}) {
  const [filter, setFilter] = useState("All notes"),
    [folder, setFolder] = useState(""),
    [query, setQuery] = useState(""),
    [focused, setFocused] = useState(false);
  const importInput = useRef<HTMLInputElement>(null);
  const importLock = useRef(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  async function importMarkdown(file: File) {
    if (importLock.current) return;
    setImportError("");
    if (file.size > 240_000) {
      setImportError("Choose a Markdown file smaller than 240 KB.");
      return;
    }
    importLock.current = true;
    setImporting(true);
    try {
      const source = (await file.text()).replace(/^\uFEFF/, "");
      if (!source.trim()) throw new Error("The Markdown file is empty.");
      const heading = source.match(/^#\s+([^\r\n]+)\r?\n(?:\r?\n)?/);
      const document = markdown.parse(heading ? source.slice(heading[0].length) : source);
      const entry = makeEntry("note", (heading?.[1] ?? file.name.replace(/\.(md|markdown)$/i, "")).trim().slice(0, 200) || "Imported note", {
        folderId: folder || null,
        description: noteText(document).slice(0, 24_000),
        data: { document },
      });
      if (await save(entry)) {
        setFilter("All notes");
        setQuery("");
        select(entry.id);
      } else {
        setImportError("Could not save the imported note.");
      }
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not import this file.");
    } finally {
      importLock.current = false;
      setImporting(false);
    }
  }

  const folders = entries.filter(
    (e) => e.kind === "folder" && e.status === "active",
  );
  const notes = entries
    .filter(
      (e) =>
        e.kind === "note" && !e.data.whiteboard &&
        (filter === "Trash"
          ? e.status === "trash"
          : filter === "Archived"
            ? e.status === "archived"
            : e.status === "active" &&
              (filter !== "Favorites" || e.data.favorite)) &&
        (!folder || e.folderId === folder) &&
        (!query ||
          [e.title, e.description, ...e.tags]
            .join(" ")
            .toLowerCase()
            .includes(query.toLowerCase())),
    )
    .sort(
      (a, b) =>
        Number(Boolean(b.data.pinned)) - Number(Boolean(a.data.pinned)) ||
        b.updatedAt.localeCompare(a.updatedAt),
    );
  const note = notes.find((n) => n.id === selected) ?? notes[0];
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Notes</h1>
          <p>A quiet place for ideas, knowledge, and everything in between.</p>
        </div>
        <div className="inline wrap">
          <input ref={importInput} type="file" accept=".md,.markdown,text/markdown" hidden onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void importMarkdown(file);
          }} />
          <button className="button" disabled={importing} onClick={() => importInput.current?.click()}>
            {importing ? "Importing..." : "Import Markdown"}
          </button>
          <button
            className="button"
            onClick={() => create({ kind: "folder", folderId: folder || null })}
          >
            <FolderPlus size={17} /> Folder
          </button>
          <button
            className="button primary"
            onClick={() => create({ kind: "note", folderId: folder || null })}
          >
            <Plus size={17} /> New note
          </button>
        </div>
      </div>
      {importError && <p role="alert">{importError}</p>}
      <div className="split">
        <section className="panel item-nav">
          <input
            aria-label="Search notes"
            placeholder="Find a note…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            aria-label="Note filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            {["All notes", "Favorites", "Archived", "Trash"].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <select
            aria-label="Note folder"
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
          >
            <option value="">All folders</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {folders.find((p) => p.id === f.folderId)?.title
                  ? folders.find((p) => p.id === f.folderId)?.title + " / "
                  : ""}
                {f.title}
              </option>
            ))}
          </select>
          {folder && (
            <button
              className="button small"
              onClick={() => {
                const f = folders.find((e) => e.id === folder);
                if (f) edit(f);
              }}
            >
              Edit folder
            </button>
          )}
          {notes.map((item) => (
            <button
              key={item.id}
              className={
                "item-button " + (note?.id === item.id ? "selected" : "")
              }
              onClick={() => select(item.id)}
            >
              {item.data.pinned ? <Pin size={16} /> : <FileText size={16} />}
              <span>{item.title}</span>
            </button>
          ))}
        </section>
        {note && note.status === "active" ? (
          <NoteEditor
            key={note.id}
            note={note}
            save={save}
            edit={() => edit(note)}
            taskFromNote={(text) => create({
              kind: "task",
              date: today,
              title: text.replace(/\s+/g, " ").slice(0, 200),
              description: text.slice(0, 24_000),
              sourceId: note.id,
            })}
            demo={demo}
            focused={focused}
            setFocused={setFocused}
            recoveryScope={recoveryScope}
          />
        ) : (
          <section className="panel note-editor">
            {note ? (
              <>
                <h2>{note.title}</h2>
                <p>{note.description}</p>
                <button className="button" onClick={() => edit(note)}>
                  Manage note
                </button>
              </>
            ) : (
              <Empty
                action="New note"
                onClick={() =>
                  create({ kind: "note", folderId: folder || null })
                }
              >
                No notes in this view.
              </Empty>
            )}
          </section>
        )}
      </div>
    </>
  );
}
