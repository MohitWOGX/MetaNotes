"use client";

import { useState } from "react";
import { ArrowRight, NotebookPen } from "lucide-react";

export default function NoteToTaskPreview() {
  const [added, setAdded] = useState(false);
  const [source, setSource] = useState(false);
  const showNote = !added || source;

  return (
    <div className="note-task-preview">
      <div aria-live="polite">
        <strong>{showNote ? "Workspace launch" : "Today’s plan"}</strong>
        <p>Pick three screens for the demo</p>
      </div>
      {showNote && !added ? (
        <button type="button" className="button small" onClick={() => setAdded(true)}>
          Add this line to Today <ArrowRight size={16} />
        </button>
      ) : (
        <button type="button" className="button small" onClick={() => setSource(!source)}>
          <NotebookPen size={16} /> {source ? "Back to Today" : "Open source note"}
        </button>
      )}
    </div>
  );
}
