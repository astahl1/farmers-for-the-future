"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dueLabel, localDate, needsAssigning, type TaskBoard, type TaskRow } from "@/lib/tasks";
import { send } from "../records/format";
import PriorityBadge from "./PriorityBadge";

const SHOWN = 5;

/** Dashboard widget: open tasks without a worker, most pressing first, assignable in place. */
export default function TasksToAssign() {
  const [board, setBoard] = useState<TaskBoard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    send<TaskBoard>("/api/tasks", "GET").then(setBoard, (e: Error) => setError(e.message));
  }, []);

  if (!board) return <p className={`text-sm ${error ? "text-red-800" : "text-stone-600"}`}>{error ?? "Loading tasks…"}</p>;

  const assign = async (task: TaskRow, workerId: string) => {
    setError(null);
    try {
      const d = await send<{ task: TaskRow }>(`/api/tasks/${task.id}`, "PATCH", { workerId });
      setBoard((b) => b && { ...b, tasks: b.tasks.map((t) => (t.id === task.id ? d.task : t)) });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const today = localDate(new Date());
  const list = needsAssigning(board.tasks);
  const hasOpen = board.tasks.some((t) => !t.doneAt);

  return (
    <div className="space-y-2">
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      {list.length === 0 ? (
        <p className="text-sm text-stone-600">{hasOpen ? "Every open task has a worker." : "No open tasks."}</p>
      ) : (
        <ul className="divide-y divide-stone-200">
          {list.slice(0, SHOWN).map((t) => {
            const due = t.dueOn ? dueLabel(t.dueOn, today) : null;
            return (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="flex flex-wrap items-center gap-2">
                    <PriorityBadge priority={t.priority} />
                    <span className="min-w-0 break-words font-semibold">{t.title}</span>
                  </p>
                  {(due || t.fieldName) && (
                    <p className="text-sm text-stone-600">
                      {due && <span className={due.overdue ? "font-semibold text-red-800" : undefined}>{due.text}</span>}
                      {due && t.fieldName && " · "}
                      {t.fieldName}
                    </p>
                  )}
                </div>
                {board.workers.length > 0 && (
                  <select
                    value=""
                    onChange={(e) => assign(t, e.target.value)}
                    aria-label={`Assign ${t.title}`}
                    className="min-h-11 w-36 rounded-md border border-stone-300 bg-white px-2 text-base"
                  >
                    <option value="">Assign to…</option>
                    {board.workers.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Link href="/tasks" className="inline-flex min-h-11 items-center text-sm font-semibold text-green-900 underline">
        {list.length > SHOWN ? `See all ${list.length} to assign` : "Open tasks"}
      </Link>
    </div>
  );
}
