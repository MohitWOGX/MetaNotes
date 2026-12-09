"use client";
import { useEffect, useRef, useState } from "react";
import { demoEntries } from "@/lib/demo";
import { localDay, recordSchema, type Entry } from "@/lib/model";
import { jsonRequest, post } from "./ui";
const key = "metanotes.demo.v1";
export function useWorkspace(demo: boolean) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const current = useRef<Entry[]>([]);
  const pending = useRef(new Set<string>());
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  function notify(message: string) {
    setNotice(message);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 5200);
  }
  function update(next: Entry[]) {
    current.current = next;
    setEntries(next);
  }
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        if (demo) {
          const saved = localStorage.getItem(key);
          const parsed = saved
            ? recordSchema.array().safeParse(JSON.parse(saved))
            : null;
          update(parsed?.success ? parsed.data : demoEntries(localDay()));
        } else {
          const result: Entry[] = [];
          let offset: number | null = 0;
          while (offset !== null && !cancelled) {
            const page = await jsonRequest("/api/entries?offset=" + offset);
            result.push(...page.entries);
            offset = page.next;
          }
          if (!cancelled) update(result);
        }
      } catch (error) {
        if (!cancelled)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Could not load your workspace.",
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
      clearTimeout(noticeTimer.current);
    };
  }, [demo]);
  async function save(entry: Entry, quiet = false) {
    if (pending.current.has(entry.id)) return false;
    const previous = current.current.find((item) => item.id === entry.id);
    const entryToSave = recordSchema.safeParse({
      ...entry,
      rev: entry.rev,
      updatedAt: new Date().toISOString(),
    });
    if (!entryToSave.success) {
      notify(
        entryToSave.error.issues[0]?.message ?? "Check the record values.",
      );
      return false;
    }
    const replace = (value: Entry) =>
      update([
        ...current.current.filter((item) => item.id !== value.id),
        value,
      ]);
    pending.current.add(entry.id);
    replace(entryToSave.data);
    try {
      if (demo) localStorage.setItem(key, JSON.stringify(current.current));
      else replace(await jsonRequest("/api/entries", post(entryToSave.data)));
      if (!quiet) notify("Saved to your workspace");
      return true;
    } catch (error) {
      if (previous) replace(previous);
      else update(current.current.filter((item) => item.id !== entry.id));
      notify(
        error instanceof Error ? error.message : "Could not save your changes.",
      );
      return false;
    } finally {
      pending.current.delete(entry.id);
    }
  }
  async function remove(entry: Entry) {
    try {
      const next = current.current.filter((item) => item.id !== entry.id);
      if (demo) localStorage.setItem(key, JSON.stringify(next));
      else
        await jsonRequest("/api/entries?id=" + entry.id, { method: "DELETE" });
      update(current.current.filter((item) => item.id !== entry.id));
      notify("Record permanently deleted.");
      return true;
    } catch (error) {
      notify(
        error instanceof Error
          ? error.message
          : "Could not delete this record.",
      );
      return false;
    }
  }
  return { entries, loading, loadError, notice, notify, save, remove };
}
