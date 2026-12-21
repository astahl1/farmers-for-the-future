"use client";

import { useState } from "react";
import { PRIORITIES, type Priority, type TaskRow, type WorkerRow } from "@/lib/tasks";
import type { Forecast } from "@/lib/weather/forecast";
import { inputClass, labelClass, primaryButton } from "../records/format";
import DueWeather from "./DueWeather";

const JOBS = ["Tillage", "Planting", "Spraying", "Spread fertilizer", "Scout for weeds and pests", "Harvest", "Baling", "Equipment repair", "Fence repair"];

export interface TaskValues {
  title: string;
  notes: string | null;
  priority: Priority;
  dueOn: string | null;
  fieldId: string | null;
  workerId: string | null;
}

/** Adds a task, or edits one when `task` is given. */
export default function TaskForm({
  task,
  workers,
  fields,
  forecast,
  onSubmit,
  onCancel,
}: {
  task?: TaskRow;
  workers: WorkerRow[];
  fields: { id: string; name: string }[];
  forecast: Forecast | null;
  onSubmit: (values: TaskValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    title: task?.title ?? "",
    notes: task?.notes ?? "",
    priority: task?.priority ?? "normal",
    dueOn: task?.dueOn ?? "",
    fieldId: task?.fieldId ?? "",
    workerId: task?.workerId ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set =
    (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        title: form.title,
        notes: form.notes || null,
        priority: form.priority as Priority,
        dueOn: form.dueOn || null,
        fieldId: form.fieldId || null,
        workerId: form.workerId || null,
      });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} aria-label={task ? `Edit ${task.title}` : "New task"} className="grid gap-4 sm:grid-cols-2">
      <label className={`${labelClass} sm:col-span-2`}>
        What needs doing?
        <input list="task-jobs" value={form.title} onChange={set("title")} className={inputClass} placeholder="Spray the north field" maxLength={120} required autoFocus />
        <datalist id="task-jobs">
          {JOBS.map((j) => (
            <option key={j} value={j} />
          ))}
        </datalist>
      </label>
      <label className={labelClass}>
        Priority
        <select value={form.priority} onChange={set("priority")} className={inputClass}>
          {PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Due date
        <input type="date" value={form.dueOn} onChange={set("dueOn")} className={inputClass} />
        <DueWeather date={form.dueOn} forecast={forecast} />
      </label>
      <label className={labelClass}>
        Field
        <select value={form.fieldId} onChange={set("fieldId")} className={inputClass}>
          <option value="">No particular field</option>
          {fields.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Assign to
        <select value={form.workerId} onChange={set("workerId")} className={inputClass}>
          <option value="">Decide later</option>
          {workers.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      </label>
      <label className={`${labelClass} sm:col-span-2`}>
        Notes
        <textarea value={form.notes} onChange={set("notes")} rows={2} maxLength={2000} className={`${inputClass} py-2`} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-800 sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : task ? "Save changes" : "Add task"}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 px-4">
          Cancel
        </button>
      </div>
    </form>
  );
}
