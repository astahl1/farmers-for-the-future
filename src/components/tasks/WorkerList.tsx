"use client";

import { useState } from "react";
import type { TaskRow, WorkerRow } from "@/lib/tasks";
import { card, inputClass, primaryButton } from "../records/format";

/** The people tasks can be given to, with how much each has on their plate. */
export default function WorkerList({
  workers,
  openTasks,
  onAdd,
  onRemove,
}: {
  workers: WorkerRow[];
  openTasks: TaskRow[];
  onAdd: (name: string) => Promise<void>;
  onRemove: (worker: WorkerRow) => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onAdd(name);
      setName("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={card} aria-labelledby="workers-heading">
      <h2 id="workers-heading" className="text-lg font-semibold">
        Workers
      </h2>
      {workers.length === 0 ? (
        <p className="mt-1 text-sm text-stone-600">Add the people who work on your farm, including yourself, so you can give them tasks.</p>
      ) : (
        <ul className="mt-2 divide-y divide-stone-100">
          {workers.map((w) => {
            const count = openTasks.filter((t) => t.workerId === w.id).length;
            return (
              <li key={w.id} className="flex items-center justify-between gap-2">
                <span className="min-w-0 break-words py-2">
                  <span className="font-medium">{w.name}</span>{" "}
                  <span className="text-sm text-stone-600">
                    {count} open {count === 1 ? "task" : "tasks"}
                  </span>
                </span>
                <button type="button" onClick={() => onRemove(w)} aria-label={`Remove ${w.name}`} className="min-h-11 px-2 text-sm text-stone-500 hover:text-red-800">
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} aria-label="Worker's name" placeholder="Name" maxLength={80} required className={inputClass} />
        <button type="submit" disabled={busy} className={primaryButton}>
          Add
        </button>
      </form>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </section>
  );
}
