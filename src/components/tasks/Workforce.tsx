"use client";

import { useState } from "react";
import { byPriority, expiryLabel, formatPhone, type TaskRow, type WorkerRow } from "@/lib/tasks";
import { card, primaryButton } from "../records/format";
import WorkerForm, { type WorkerValues } from "./WorkerForm";

const EXPIRY = { expired: "font-semibold text-red-800", soon: "font-semibold text-amber-800" };

/** The people on the farm: contact details, certifications and open tasks. */
export default function Workforce({
  workers,
  openTasks,
  today,
  renderTasks,
  onAdd,
  onSave,
  onRemove,
}: {
  workers: WorkerRow[];
  openTasks: TaskRow[];
  today: string;
  renderTasks: (tasks: TaskRow[]) => React.ReactNode;
  onAdd: (values: WorkerValues) => Promise<void>;
  onSave: (id: string, values: WorkerValues) => Promise<void>;
  onRemove: (worker: WorkerRow) => void;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <section id="workforce" className="min-w-0 scroll-mt-4 space-y-4" aria-labelledby="workforce-heading">
      <div className="flex min-h-11 items-center justify-between gap-4">
        <h2 id="workforce-heading" className="text-xl font-bold text-forest">
          Workforce
        </h2>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={primaryButton}>
            Add worker
          </button>
        )}
      </div>
      {adding && (
        <div className={card}>
          <h3 className="mb-3 text-lg font-semibold">New worker</h3>
          <WorkerForm
            onSubmit={async (values) => {
              await onAdd(values);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </div>
      )}
      {workers.length === 0 && !adding && (
        <p className={`${card} text-sm text-stone-600`}>Add the people who work on your farm, including yourself, so you can give them tasks.</p>
      )}
      {workers.map((w) => (
        <WorkerCard
          key={w.id}
          worker={w}
          tasks={openTasks.filter((t) => t.workerId === w.id).sort(byPriority)}
          today={today}
          renderTasks={renderTasks}
          onSave={(values) => onSave(w.id, values)}
          onRemove={() => onRemove(w)}
        />
      ))}
    </section>
  );
}

function WorkerCard({
  worker: w,
  tasks,
  today,
  renderTasks,
  onSave,
  onRemove,
}: {
  worker: WorkerRow;
  tasks: TaskRow[];
  today: string;
  renderTasks: (tasks: TaskRow[]) => React.ReactNode;
  onSave: (values: WorkerValues) => Promise<void>;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const contact = "inline-flex min-h-11 min-w-0 items-center break-all font-semibold text-green-900 underline";

  return (
    <section className={card} aria-labelledby={`worker-${w.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`worker-${w.id}`} className="break-words text-lg font-semibold">
            {w.name}
          </h3>
          <p className="text-sm text-stone-600">{tasks.length === 0 ? "No open tasks" : `${tasks.length} open ${tasks.length === 1 ? "task" : "tasks"}`}</p>
        </div>
        {!editing && (
          <div className="flex shrink-0 gap-1">
            <button type="button" onClick={() => setEditing(true)} aria-label={`Edit ${w.name}`} className="min-h-11 px-2 text-sm font-semibold text-stone-700">
              Edit
            </button>
            <button type="button" onClick={onRemove} aria-label={`Remove ${w.name}`} className="min-h-11 px-2 text-sm font-semibold text-stone-500 hover:text-red-800">
              Remove
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <div className="mt-4">
          <WorkerForm
            worker={w}
            onSubmit={async (values) => {
              await onSave(values);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <>
          {(w.phone || w.email) && (
            <p className="flex flex-wrap items-center gap-x-5 text-sm">
              {w.phone && (
                <a href={`tel:${w.phone}`} className={contact}>
                  {formatPhone(w.phone)}
                </a>
              )}
              {w.email && (
                <a href={`mailto:${w.email}`} className={contact}>
                  {w.email}
                </a>
              )}
              {w.phone && <span className="text-stone-600">{w.smsConsent ? "Agreed to texts" : "Hasn't agreed to texts"}</span>}
            </p>
          )}
          {w.certifications.length > 0 && (
            <ul className="mt-1 space-y-1 text-sm" aria-label={`${w.name}'s certifications`}>
              {w.certifications.map((c, i) => {
                const expiry = expiryLabel(c.expiresOn, today);
                return (
                  <li key={i} className="break-words">
                    <span className="font-medium">{c.name}</span>
                    {c.number && <span className="text-stone-600"> · No. {c.number}</span>}
                    {expiry && <span className={expiry.alert ? EXPIRY[expiry.alert] : "text-stone-600"}> · {expiry.text}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {tasks.length > 0 && <div className="mt-3 border-t border-stone-200">{renderTasks(tasks)}</div>}
    </section>
  );
}
