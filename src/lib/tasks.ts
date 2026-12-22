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

export const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

/** A US number typed any way, as +1 and ten digits; null if it isn't one. */
export function normalizePhone(typed: string): string | null {
  const digits = typed.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits) && !/[a-z]/i.test(typed) ? `+1${digits}` : null;
}

/** +15855550123 as (585) 555-0123. */
export const formatPhone = (phone: string) => phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");

/** An optional US phone number, typed any way. */
export const phone = z.preprocess(
  blankToNull,
  z
    .string()
    .nullable()
    .transform((v, ctx) => {
      if (v === null) return null;
      const normalized = normalizePhone(v);
      if (!normalized) ctx.addIssue({ code: "custom", message: "Enter a 10-digit US phone number." });
      return normalized;
    }),
);

/** The whole worker form. Saving replaces everything, including the list of certifications. */
export const workerSave = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(80),
  phone,
  email: z.preprocess(blankToNull, z.string().trim().max(200).pipe(z.email("Check the email address.")).nullable()),
  /** The worker agreed to get text messages. Ignored without a phone number. */
  smsConsent: z.boolean(),
  certifications: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Name each certification.").max(120),
        number: z.preprocess(blankToNull, z.string().trim().max(60).nullable()),
        expiresOn: isoDate.transform((v) => v ?? null),
      }),
    )
    .max(20),
});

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

export interface Certification {
  name: string;
  number: string | null;
  expiresOn: string | null;
}

export interface WorkerRow {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  smsConsent: boolean;
  certifications: Certification[];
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

/** Certifications are flagged this many days before they run out, to leave time to renew. */
const RENEW_DAYS = 60;

/** "Expired May 3", "Expires Jun 1", or null without a date; `alert` says how loudly to show it. */
export function expiryLabel(expiresOn: string | null, today: string): { text: string; alert: "expired" | "soon" | null } | null {
  if (!expiresOn) return null;
  const days = (Date.parse(expiresOn) - Date.parse(today)) / 86_400_000;
  const date = new Date(`${expiresOn}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });
  return { text: `${days < 0 ? "Expired" : "Expires"} ${date}`, alert: days < 0 ? "expired" : days <= RENEW_DAYS ? "soon" : null };
}

/** The job as a short text message. The due date is spelled out, since it may be read another day. */
export function taskMessage(t: Pick<TaskRow, "title" | "priority" | "dueOn" | "fieldName" | "notes">): string {
  return [
    t.title,
    t.fieldName && `Field: ${t.fieldName}`,
    t.dueOn &&
      `Due ${new Date(`${t.dueOn}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })}`,
    (t.priority === "urgent" || t.priority === "high") && `Priority: ${t.priority}`,
    t.notes,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Opens a new message on the phone this is tapped on, ready to send. "?&" works on both iPhone and Android. */
export const smsLink = (phone: string, body: string) => `sms:${phone}?&body=${encodeURIComponent(body)}`;
