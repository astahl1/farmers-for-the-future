import { and, asc, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { z } from "zod";
import type { TaskBoard, TaskRow, WorkerRow, taskCreate, taskUpdate, workerSave } from "@/lib/tasks";
import { db } from "./index";
import { fields, tasks, workerCertifications, workers } from "./schema";

/** How many finished tasks the page shows. */
const DONE_SHOWN = 30;

/** Thrown when a task names a field or worker that isn't on this farm. */
export class UnknownReferenceError extends Error {}

const selectTasks = () =>
  db
    .select({ task: tasks, fieldName: fields.name, workerName: workers.name })
    .from(tasks)
    .leftJoin(fields, eq(fields.id, tasks.fieldId))
    .leftJoin(workers, eq(workers.id, tasks.workerId));

const toTaskRow = ({ task: t, fieldName, workerName }: Awaited<ReturnType<typeof selectTasks>>[number]): TaskRow => ({
  id: t.id,
  title: t.title,
  notes: t.notes,
  priority: t.priority,
  dueOn: t.dueOn,
  fieldId: t.fieldId,
  fieldName,
  workerId: t.workerId,
  workerName,
  doneAt: t.doneAt?.toISOString() ?? null,
  createdAt: t.createdAt.toISOString(),
});

/** Every open task, the latest finished ones, and the workers and fields to pick from. */
export async function taskBoard(farmId: string): Promise<TaskBoard> {
  const [open, done, workerRows, fieldRows] = await Promise.all([
    selectTasks().where(and(eq(tasks.farmId, farmId), isNull(tasks.doneAt))),
    selectTasks()
      .where(and(eq(tasks.farmId, farmId), isNotNull(tasks.doneAt)))
      .orderBy(desc(tasks.doneAt))
      .limit(DONE_SHOWN),
    listWorkers(farmId),
    db.select({ id: fields.id, name: fields.name }).from(fields).where(eq(fields.farmId, farmId)).orderBy(asc(fields.name)),
  ]);
  return { tasks: [...open, ...done].map(toTaskRow), workers: workerRows, fields: fieldRows };
}

async function getTask(farmId: string, id: string): Promise<TaskRow | null> {
  const [row] = await selectTasks().where(and(eq(tasks.id, id), eq(tasks.farmId, farmId)));
  return row ? toTaskRow(row) : null;
}

async function checkReferences(farmId: string, ref: { fieldId?: string | null; workerId?: string | null }) {
  if (ref.fieldId) {
    const [f] = await db
      .select({ id: fields.id })
      .from(fields)
      .where(and(eq(fields.id, ref.fieldId), eq(fields.farmId, farmId)));
    if (!f) throw new UnknownReferenceError("That field is no longer on your farm.");
  }
  if (ref.workerId) {
    const [w] = await db
      .select({ id: workers.id })
      .from(workers)
      .where(and(eq(workers.id, ref.workerId), eq(workers.farmId, farmId), isNull(workers.removedAt)));
    if (!w) throw new UnknownReferenceError("That worker is no longer on your list.");
  }
}

export async function createTask(farmId: string, input: z.infer<typeof taskCreate>): Promise<TaskRow> {
  await checkReferences(farmId, input);
  const [row] = await db
    .insert(tasks)
    .values({ ...input, notes: input.notes || null, farmId })
    .returning({ id: tasks.id });
  return (await getTask(farmId, row.id))!;
}

export async function updateTask(farmId: string, id: string, patch: z.infer<typeof taskUpdate>): Promise<TaskRow | null> {
  await checkReferences(farmId, patch);
  const { done, ...set } = patch;
  const values: Partial<typeof tasks.$inferInsert> = { ...set };
  if (done !== undefined) values.doneAt = done ? new Date() : null;
  if (done === false && set.workerId === undefined) {
    // Reopened after its worker left the list: it needs assigning again.
    const [gone] = await db
      .select({ id: workers.id })
      .from(tasks)
      .innerJoin(workers, eq(workers.id, tasks.workerId))
      .where(and(eq(tasks.id, id), eq(tasks.farmId, farmId), isNotNull(workers.removedAt)));
    if (gone) values.workerId = null;
  }
  if (Object.values(values).some((v) => v !== undefined)) {
    await db
      .update(tasks)
      .set(values)
      .where(and(eq(tasks.id, id), eq(tasks.farmId, farmId)));
  }
  return getTask(farmId, id);
}

export async function deleteTask(farmId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(tasks)
    .where(and(eq(tasks.id, id), eq(tasks.farmId, farmId)))
    .returning({ id: tasks.id });
  return rows.length > 0;
}

/** The farm's current workers with their certifications; just one of them when `id` is given. */
async function listWorkers(farmId: string, id?: string): Promise<WorkerRow[]> {
  const rows = await db
    .select()
    .from(workers)
    .where(and(eq(workers.farmId, farmId), isNull(workers.removedAt), id ? eq(workers.id, id) : undefined))
    .orderBy(asc(workers.name));
  const certs = rows.length
    ? await db
        .select()
        .from(workerCertifications)
        .where(inArray(workerCertifications.workerId, rows.map((w) => w.id)))
        .orderBy(asc(workerCertifications.expiresOn), asc(workerCertifications.name))
    : [];
  return rows.map((w) => ({
    id: w.id,
    name: w.name,
    phone: w.phone,
    email: w.email,
    smsConsent: !!w.smsConsentAt,
    certifications: certs.filter((c) => c.workerId === w.id).map(({ name, number, expiresOn }) => ({ name, number, expiresOn })),
  }));
}

type WorkerInput = z.infer<typeof workerSave>;

export async function createWorker(farmId: string, input: WorkerInput): Promise<WorkerRow> {
  const id = await db.transaction(async (tx) => {
    const { name, phone, email, smsConsent, certifications } = input;
    const [row] = await tx
      .insert(workers)
      .values({ farmId, name, phone, email, smsConsentAt: phone && smsConsent ? new Date() : null })
      .returning({ id: workers.id });
    if (certifications.length) await tx.insert(workerCertifications).values(certifications.map((c) => ({ ...c, workerId: row.id })));
    return row.id;
  });
  return (await listWorkers(farmId, id))[0];
}

export async function updateWorker(farmId: string, id: string, input: WorkerInput): Promise<WorkerRow | null> {
  const found = await db.transaction(async (tx) => {
    const { name, phone, email, smsConsent, certifications } = input;
    const mine = and(eq(workers.id, id), eq(workers.farmId, farmId), isNull(workers.removedAt));
    const [before] = await tx.select().from(workers).where(mine).for("update");
    if (!before) return false;
    // Keep the date the worker first agreed, unless the number is a new one.
    const agreed = before.phone === phone ? before.smsConsentAt : null;
    await tx
      .update(workers)
      .set({ name, phone, email, smsConsentAt: phone && smsConsent ? (agreed ?? new Date()) : null })
      .where(mine);
    await tx.delete(workerCertifications).where(eq(workerCertifications.workerId, id));
    if (certifications.length) await tx.insert(workerCertifications).values(certifications.map((c) => ({ ...c, workerId: id })));
    return true;
  });
  return found ? (await listWorkers(farmId, id))[0] : null;
}

/**
 * Takes a worker off the list and puts their open tasks back in the pile to
 * assign. Only the name is kept, for finished tasks.
 */
export async function removeWorker(farmId: string, id: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const rows = await tx
      .update(workers)
      .set({ removedAt: new Date(), phone: null, email: null, smsConsentAt: null })
      .where(and(eq(workers.id, id), eq(workers.farmId, farmId), isNull(workers.removedAt)))
      .returning({ id: workers.id });
    if (!rows.length) return false;
    await tx.delete(workerCertifications).where(eq(workerCertifications.workerId, id));
    await tx
      .update(tasks)
      .set({ workerId: null })
      .where(and(eq(tasks.workerId, id), isNull(tasks.doneAt)));
    return true;
  });
}
