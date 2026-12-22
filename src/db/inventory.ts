import { and, asc, count, eq, inArray, lt, max, sql } from "drizzle-orm";
import { MAX_EQUIPMENT, MAX_PHOTOS, type Category, type EquipmentInput, type EquipmentRow, type Status } from "@/lib/inventory/inventory";
import type { PhotoUpload } from "@/lib/inventory/upload";
import { db } from "./index";
import { equipment, equipmentPhotos, photoReads } from "./schema";

/** Thrown with a message to show when a farm has reached a limit. */
export class InventoryLimitError extends Error {}

/** Times a day one farm can have photos read. */
const READS_PER_DAY = 60;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const toRow = (e: typeof equipment.$inferSelect, photoIds: string[]): EquipmentRow => ({
  id: e.id,
  name: e.name,
  category: e.category as Category,
  status: e.status as Status,
  make: e.make,
  model: e.model,
  year: e.year,
  serialNumber: e.serialNumber,
  hours: e.hours == null ? null : Number(e.hours),
  value: e.value == null ? null : Number(e.value),
  notes: e.notes,
  createdAt: e.createdAt.toISOString(),
  photoIds,
});

const toValues = (i: EquipmentInput) => ({
  name: i.name,
  category: i.category,
  status: i.status,
  make: i.make,
  model: i.model,
  year: i.year,
  serialNumber: i.serialNumber,
  hours: i.hours?.toString() ?? null,
  value: i.value?.toString() ?? null,
  notes: i.notes,
});

const photoIdsOf = async (tx: Tx, equipmentId: string) =>
  (
    await tx
      .select({ id: equipmentPhotos.id })
      .from(equipmentPhotos)
      .where(eq(equipmentPhotos.equipmentId, equipmentId))
      .orderBy(asc(equipmentPhotos.position))
  ).map((p) => p.id);

async function addPhotos(tx: Tx, equipmentId: string, photos: PhotoUpload[]) {
  if (!photos.length) return;
  const [{ last }] = await tx
    .select({ last: max(equipmentPhotos.position) })
    .from(equipmentPhotos)
    .where(eq(equipmentPhotos.equipmentId, equipmentId));
  await tx.insert(equipmentPhotos).values(photos.map((p, i) => ({ equipmentId, position: (last ?? -1) + 1 + i, ...p })));
}

export async function listEquipment(farmId: string): Promise<EquipmentRow[]> {
  const [rows, photos] = await Promise.all([
    db.select().from(equipment).where(eq(equipment.farmId, farmId)).orderBy(asc(equipment.name), asc(equipment.createdAt)),
    db
      .select({ id: equipmentPhotos.id, equipmentId: equipmentPhotos.equipmentId })
      .from(equipmentPhotos)
      .innerJoin(equipment, eq(equipment.id, equipmentPhotos.equipmentId))
      .where(eq(equipment.farmId, farmId))
      .orderBy(asc(equipmentPhotos.position)),
  ]);
  const byItem = Map.groupBy(photos, (p) => p.equipmentId);
  return rows.map((e) => toRow(e, (byItem.get(e.id) ?? []).map((p) => p.id)));
}

export async function createEquipment(farmId: string, input: EquipmentInput, photos: PhotoUpload[]): Promise<EquipmentRow> {
  return db.transaction(async (tx) => {
    const [{ n }] = await tx.select({ n: count() }).from(equipment).where(eq(equipment.farmId, farmId));
    if (n >= MAX_EQUIPMENT) throw new InventoryLimitError(`Your inventory is full (${MAX_EQUIPMENT} items). Delete something to add more.`);
    const [row] = await tx
      .insert(equipment)
      .values({ farmId, ...toValues(input) })
      .returning();
    await addPhotos(tx, row.id, photos);
    return toRow(row, await photoIdsOf(tx, row.id));
  });
}

export async function updateEquipment(farmId: string, id: string, input: EquipmentInput, removePhotoIds: string[], photos: PhotoUpload[]): Promise<EquipmentRow | null> {
  return db.transaction(async (tx) => {
    // The update locks the row, so two saves at once can't both add photos past the limit.
    const [row] = await tx
      .update(equipment)
      .set(toValues(input))
      .where(and(eq(equipment.id, id), eq(equipment.farmId, farmId)))
      .returning();
    if (!row) return null;
    if (removePhotoIds.length) {
      await tx.delete(equipmentPhotos).where(and(eq(equipmentPhotos.equipmentId, id), inArray(equipmentPhotos.id, removePhotoIds)));
    }
    await addPhotos(tx, id, photos);
    const photoIds = await photoIdsOf(tx, id);
    if (photoIds.length > MAX_PHOTOS) throw new InventoryLimitError(`Keep up to ${MAX_PHOTOS} photos for each item.`);
    return toRow(row, photoIds);
  });
}

export async function deleteEquipment(farmId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(equipment)
    .where(and(eq(equipment.id, id), eq(equipment.farmId, farmId)))
    .returning({ id: equipment.id });
  return rows.length > 0;
}

/** One photo's JPEG, if it belongs to this farm. */
export async function equipmentPhoto(farmId: string, id: string, size: "thumb" | "full"): Promise<Buffer | null> {
  const [row] = await db
    .select({ jpeg: equipmentPhotos[size] })
    .from(equipmentPhotos)
    .innerJoin(equipment, eq(equipment.id, equipmentPhotos.equipmentId))
    .where(and(eq(equipmentPhotos.id, id), eq(equipment.farmId, farmId)));
  return row?.jpeg ?? null;
}

/** Counts one photo reading for today; throws once the farm has used up the day's. */
export async function countPhotoRead(farmId: string) {
  const rows = await db
    .insert(photoReads)
    .values({ farmId, day: new Date().toISOString().slice(0, 10), count: 1 })
    .onConflictDoUpdate({
      target: [photoReads.farmId, photoReads.day],
      set: { count: sql`${photoReads.count} + 1` },
      setWhere: lt(photoReads.count, READS_PER_DAY),
    })
    .returning({ count: photoReads.count });
  if (!rows.length) throw new InventoryLimitError("You've reached today's limit for reading photos. Fill in the details yourself, or try again tomorrow.");
}
