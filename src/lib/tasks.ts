import { z } from "zod";
import { isoDate } from "./records";

/** Most pressing first; the order here is the sort order everywhere. */
export const PRIORITIES = [
  { value: "urgent", label: "Urgent" },
  { value: "high", label: "High" },
  { value: "normal", label: "Normal" },
  { value: "low", label: "Low" },
] as const;

export type Priority = (typeof PRIORITIES)[number]["value"];

const rank = (p: Priority) => PRIORITIES.findIndex((x) => x.value === p);

const title = z.string().trim().min(1, "Say what needs doing.").max(120);
const notes = z.string().trim().max(2000).nullable().optional();
const priority = z.enum(PRIORITIES.map((p) => p.value) as [Priority, ...Priority[]]);
const optionalId = z.uuid().nullable().optional();

export const taskCreate = z.object({
  title,
  notes,
  priority: priority.default("normal"),
  dueOn: isoDate,
  fieldId: optionalId,
  workerId: optionalId,
});

export const taskUpdate = z.object({
  title: title.optional(),
  notes,
  priority: priority.optional(),
  dueOn: isoDate,
  fieldId: optionalId,
  workerId: optionalId,
  done: z.boolean().optional(),
});

export const workerCreate = z.object({ name: z.string().trim().min(1, "Enter a name.").max(80) });

export interface TaskRow {
  id: string;
  title: string;
  notes: string | null;
  priority: Priority;
  dueOn: string | null;
  fieldId: string | null;
  fieldName: string | null;
  workerId: string | null;
  workerName: string | null;
  doneAt: string | null;
  createdAt: string;
}

export interface WorkerRow {
  id: string;
  name: string;
}

export interface TaskBoard {
  tasks: TaskRow[];
  workers: WorkerRow[];
  fields: { id: string; name: string }[];
}

type Sortable = Pick<TaskRow, "priority" | "dueOn" | "createdAt">;

/** Highest priority first, then the earliest due date (undated last), then the oldest. */
export function byPriority(a: Sortable, b: Sortable): number {
  return (
    rank(a.priority) - rank(b.priority) ||
    (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999") ||
    a.createdAt.localeCompare(b.createdAt)
  );
}

/** Open tasks nobody has been given yet, in the order to deal with them. */
export const needsAssigning = <T extends Sortable & Pick<TaskRow, "doneAt" | "workerId">>(tasks: T[]): T[] =>
  tasks.filter((t) => !t.doneAt && !t.workerId).sort(byPriority);

/** A date as YYYY-MM-DD in the browser's (or server's) own time zone. */
export function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "Overdue, May 3", "Due today", "Due tomorrow" or "Due Fri, May 8". */
export function dueLabel(dueOn: string, today: string): { text: string; overdue: boolean } {
  const days = Math.round((Date.parse(dueOn) - Date.parse(today)) / 86_400_000);
  const format = (o: Intl.DateTimeFormatOptions) =>
    new Date(`${dueOn}T12:00:00Z`).toLocaleDateString("en-US", {
      timeZone: "UTC",
      month: "short",
      day: "numeric",
      ...(dueOn.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
      ...o,
    });
  if (days < 0) return { text: `Overdue, ${format({})}`, overdue: true };
  if (days === 0) return { text: "Due today", overdue: false };
  if (days === 1) return { text: "Due tomorrow", overdue: false };
  return { text: `Due ${format({ weekday: "short" })}`, overdue: false };
}
