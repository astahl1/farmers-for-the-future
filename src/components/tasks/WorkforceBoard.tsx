"use client";

import { useEffect, useState } from "react";
import { dueLabel, localDate, needsAssigning, smsLink, taskMessage, type TaskBoard as Board, type TaskRow, type WorkerRow } from "@/lib/tasks";
import type { Forecast } from "@/lib/weather/forecast";
import { card, primaryButton, send } from "../records/format";
import { useGet } from "../useGet";
import DueWeather from "./DueWeather";
import PriorityBadge from "./PriorityBadge";
import TaskForm, { type TaskValues } from "./TaskForm";
import type { WorkerValues } from "./WorkerForm";
import Workforce from "./Workforce";

export default function WorkforceBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // The forecast is a planning extra: if it can't load, the tasks still work without it.
  const forecast = useGet<{ forecast: Forecast | null }>("/api/forecast").data?.forecast ?? null;

  useEffect(() => {
    send<Board>("/api/tasks", "GET").then(setBoard, (e: Error) => setLoadError(e.message));
  }, []);

  if (loadError) return <p className="mx-auto max-w-6xl px-6 py-6 text-red-800">{loadError}</p>;
  if (!board) return <p className="mx-auto max-w-6xl px-6 py-6 text-stone-600">Loading workforce and tasks…</p>;

  const { workers, fields } = board;
  const setTasks = (change: (tasks: TaskRow[]) => TaskRow[]) => setBoard((b) => b && { ...b, tasks: change(b.tasks) });
  const attempt = (work: Promise<unknown>) => {
    setError(null);
    work.catch((e: Error) => setError(e.message));
  };

  const create = async (values: TaskValues) => {
    const d = await send<{ task: TaskRow }>("/api/tasks", "POST", values);
    setTasks((ts) => [...ts, d.task]);
    setAdding(false);
  };
  const update = async (id: string, patch: Partial<TaskValues> & { done?: boolean }) => {
    const d = await send<{ task: TaskRow }>(`/api/tasks/${id}`, "PATCH", patch);
    setTasks((ts) => ts.map((t) => (t.id === id ? d.task : t)));
  };
  const remove = async (task: TaskRow) => {
    if (!window.confirm(`Delete "${task.title}"?`)) return;
    await send(`/api/tasks/${task.id}`, "DELETE");
    setTasks((ts) => ts.filter((t) => t.id !== task.id));
  };
  const putWorker = (worker: WorkerRow) =>
    setBoard(
      (b) =>
        b && {
          ...b,
          workers: [...b.workers.filter((w) => w.id !== worker.id), worker].sort((x, y) => x.name.localeCompare(y.name)),
          tasks: b.tasks.map((t) => (t.workerId === worker.id ? { ...t, workerName: worker.name } : t)),
        },
    );
  const addWorker = async (values: WorkerValues) => putWorker((await send<{ worker: WorkerRow }>("/api/workers", "POST", values)).worker);
  const saveWorker = async (id: string, values: WorkerValues) =>
    putWorker((await send<{ worker: WorkerRow }>(`/api/workers/${id}`, "PUT", values)).worker);
  const removeWorker = async (worker: WorkerRow) => {
    const count = open.filter((t) => t.workerId === worker.id).length;
    const after = count ? ` Their ${count} open ${count === 1 ? "task goes" : "tasks go"} back to "Needs assigning".` : "";
    if (!window.confirm(`Remove ${worker.name} from your workers? Their contact details and certifications will be deleted.${after}`)) return;
    await send(`/api/workers/${worker.id}`, "DELETE");
    setBoard(
      (b) =>
        b && {
          ...b,
          workers: b.workers.filter((w) => w.id !== worker.id),
          tasks: b.tasks.map((t) => (t.workerId === worker.id && !t.doneAt ? { ...t, workerId: null, workerName: null } : t)),
        },
    );
  };

  const today = localDate(new Date());
  const open = board.tasks.filter((t) => !t.doneAt);
  const unassigned = needsAssigning(board.tasks);
  const done = board.tasks.filter((t) => t.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!));
  const list = (tasks: TaskRow[]) => (
    <ul className="mt-2 divide-y divide-stone-200">
      {tasks.map((t) => (
        <TaskItem
          key={t.id}
          task={t}
          board={board}
          today={today}
          forecast={forecast}
          onUpdate={(patch) => update(t.id, patch)}
          onDelete={() => attempt(remove(t))}
          onError={setError}
        />
      ))}
    </ul>
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-forest">Workforce and task management</h1>
        <p className="text-stone-600">See who is working on what, and give each job to a worker by priority.</p>
        <p className="mt-2 flex flex-wrap gap-x-5 text-sm font-semibold text-green-900">
          <a href="#workforce" className="inline-flex min-h-11 items-center underline">
            {workers.length} {workers.length === 1 ? "worker" : "workers"}
          </a>
          <a href="#tasks" className="inline-flex min-h-11 items-center underline">
            {unassigned.length} to assign
          </a>
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}{" "}
          <button type="button" className="underline" onClick={() => setError(null)}>
            Dismiss
          </button>
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Workforce workers={workers} openTasks={open} today={today} renderTasks={list} onAdd={addWorker} onSave={saveWorker} onRemove={(w) => attempt(removeWorker(w))} />

        <section id="tasks" className="min-w-0 scroll-mt-4 space-y-4" aria-labelledby="tasks-heading">
          <div className="flex min-h-11 items-center justify-between gap-4">
            <h2 id="tasks-heading" className="text-xl font-bold text-forest">
              Tasks
            </h2>
            {!adding && (
              <button type="button" onClick={() => setAdding(true)} className={primaryButton}>
                New task
              </button>
            )}
          </div>

          {adding && (
            <section className={card}>
              <h3 className="mb-3 text-lg font-semibold">New task</h3>
              <TaskForm workers={workers} fields={fields} forecast={forecast} onSubmit={create} onCancel={() => setAdding(false)} />
            </section>
          )}

          <section className={card} aria-labelledby="unassigned-heading">
            <div className="flex items-baseline justify-between gap-3">
              <h3 id="unassigned-heading" className="text-lg font-semibold">
                Needs assigning
              </h3>
              <span className="shrink-0 text-sm text-stone-600">
                {unassigned.length} {unassigned.length === 1 ? "task" : "tasks"}
              </span>
            </div>
            {unassigned.length > 0 ? (
              list(unassigned)
            ) : (
              <p className="mt-1 text-sm text-stone-600">
                {open.length ? "Every open task has a worker." : "No open tasks. Add the next job that needs doing."}
              </p>
            )}
          </section>

          {done.length > 0 && (
            <details className={card}>
              <summary className="min-h-11 cursor-pointer content-center text-lg font-semibold">Recently finished ({done.length})</summary>
              <ul className="divide-y divide-stone-200">
                {done.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0 break-words">
                      {t.title}
                      <span className="block text-sm text-stone-600">
                        {[t.workerName, t.fieldName, `Finished ${new Date(t.doneAt!).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    <button type="button" onClick={() => attempt(update(t.id, { done: false }))} aria-label={`Reopen ${t.title}`} className="min-h-11 px-2 text-sm font-semibold text-green-900">
                      Reopen
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      </div>
    </main>
  );
}

function TaskItem({
  task: t,
  board,
  today,
  forecast,
  onUpdate,
  onDelete,
  onError,
}: {
  task: TaskRow;
  board: Board;
  today: string;
  forecast: Forecast | null;
  onUpdate: (patch: Partial<TaskValues> & { done?: boolean }) => Promise<void>;
  onDelete: () => void;
  onError: (message: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const worker = board.workers.find((w) => w.id === t.workerId);
  const textable = worker?.smsConsent ? worker.phone : null;
  const due = t.dueOn ? dueLabel(t.dueOn, today) : null;

  const quick = async (patch: Parameters<typeof onUpdate>[0]) => {
    setBusy(true);
    try {
      await onUpdate(patch);
    } catch (e) {
      onError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <li className="py-4">
        <TaskForm
          task={t}
          workers={board.workers}
          fields={board.fields}
          forecast={forecast}
          onSubmit={async (values) => {
            await onUpdate(values);
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      </li>
    );
  }

  const link = "min-h-11 px-2 text-sm font-semibold";
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
      <div className="min-w-0 flex-1 basis-60">
        <p className="flex flex-wrap items-center gap-2">
          <PriorityBadge priority={t.priority} />
          <span className="min-w-0 break-words font-semibold">{t.title}</span>
        </p>
        {(due || t.fieldName) && (
          <p className="mt-1 text-sm text-stone-600">
            {due && <span className={due.overdue ? "font-semibold text-red-800" : undefined}>{due.text}</span>}
            {due && t.fieldName && " · "}
            {t.fieldName}
          </p>
        )}
        <DueWeather date={t.dueOn} forecast={forecast} />
        {t.notes && <p className="mt-1 whitespace-pre-line break-words text-sm text-stone-700">{t.notes}</p>}
        {/* Computers often have no app for texts, so only phones and tablets get the link. */}
        {textable && (
          <a href={smsLink(textable, taskMessage(t))} className="inline-flex min-h-11 items-center text-sm font-semibold text-green-900 underline lg:hidden">
            Text this to {t.workerName}
          </a>
        )}
      </div>
      <div className="flex w-full items-center gap-1 sm:w-auto">
        <select
          value={t.workerId ?? ""}
          onChange={(e) => quick({ workerId: e.target.value || null })}
          disabled={busy || board.workers.length === 0}
          aria-label={`Assign ${t.title}`}
          className="min-h-11 min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-2 text-base sm:w-40 sm:flex-none disabled:text-stone-500"
        >
          <option value="">{board.workers.length ? "Assign to…" : "No workers yet"}</option>
          {board.workers.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
        <button type="button" disabled={busy} onClick={() => quick({ done: true })} aria-label={`Mark ${t.title} done`} className={`${link} text-green-900`}>
          Done
        </button>
        <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${t.title}`} className={`${link} text-stone-700`}>
          Edit
        </button>
        <button type="button" onClick={onDelete} aria-label={`Delete ${t.title}`} className={`${link} text-stone-500 hover:text-red-800`}>
          Delete
        </button>
      </div>
    </li>
  );
}
