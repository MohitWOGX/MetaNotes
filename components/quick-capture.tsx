"use client";

import { useRef, useState, type FormEvent } from "react";
import { makeEntry, type Entry } from "@/lib/model";
import { Modal } from "./ui";

export default function QuickCapture({ save, close, open }: {
  save: (entry: Entry) => Promise<boolean>;
  close: () => void;
  open: (id: string) => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = text.trim();
    if (!content || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const note = makeEntry("note", content.split("\n")[0].trim().slice(0, 200), {
        description: content,
        data: {
          document: {
            type: "doc",
            content: content.split(/\r?\n/).map((line) => ({
              type: "paragraph",
              content: line ? [{ type: "text", text: line }] : [],
            })),
          },
        },
      });
      if (await save(note)) open(note.id);
      else setError("The note could not be saved. Your text is still here.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "The note could not be saved.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <Modal title="Quick capture" close={() => { if (!pending.current) close(); }}>
      <form className="form-stack" onSubmit={submit}>
        <label>
          Note
          <textarea data-initial-focus value={text} rows={6} maxLength={24_000} required placeholder="Write or paste something to remember" onChange={(event) => setText(event.target.value)} onKeyDown={(event) => {
            if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }} />
        </label>
        <p className="muted">Press Ctrl+Enter or Command+Enter to save.</p>
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="button primary" disabled={busy || !text.trim()}>
          {busy ? "Saving..." : "Save note"}
        </button>
      </form>
    </Modal>
  );
}
