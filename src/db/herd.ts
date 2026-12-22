import { and, desc, eq, getTableColumns, gte, lte, ne } from "drizzle-orm";
import type { z } from "zod";
import { addDays, firstDay, MAX_PICKUP_DAYS, overlaps, shortDate, type dairyRateSave, type HerdData, type herdCountSave, type milkSave } from "@/lib/herd";
import { db } from "./index";
import { dairyRates, farms, herdCounts, milkRecords } from "./schema";

/** More than a year of daily records. */
const MILK_SHOWN = 400;
const COUNTS_SHOWN = 60;
const RATES_SHOWN = 60;

/** Thrown when a record covers a day that already has milk recorded. */
export class MilkOverlapError extends Error {}

const { farmId: _countFarm, ...countColumns } = getTableColumns(herdCounts);
const { farmId: _milkFarm, ...milkColumns } = getTableColumns(milkRecords);
const { farmId: _rateFarm, ...rateColumns } = getTableColumns(dairyRates);

export async function herdData(farmId: string): Promise<HerdData> {
  const [counts, milk, rates] = await Promise.all([
    db.select(countColumns).from(herdCounts).where(eq(herdCounts.farmId, farmId)).orderBy(desc(herdCounts.countedOn)).limit(COUNTS_SHOWN),
    db.select(milkColumns).from(milkRecords).where(eq(milkRecords.farmId, farmId)).orderBy(desc(milkRecords.recordedOn)).limit(MILK_SHOWN),
    db.select(rateColumns).from(dairyRates).where(eq(dairyRates.farmId, farmId)).orderBy(desc(dairyRates.startsOn)).limit(RATES_SHOWN),
  ]);
  return { counts, milk, rates };
}

/** Saves the count for a day, replacing one already saved for it. */
export async function saveHerdCount(farmId: string, input: z.infer<typeof herdCountSave>) {
  const { countedOn, ...animals } = input;
  await db
    .insert(herdCounts)
    .values({ farmId, countedOn, ...animals })
    .onConflictDoUpdate({ target: [herdCounts.farmId, herdCounts.countedOn], set: animals });
}

export async function deleteHerdCount(farmId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(herdCounts)
    .where(and(eq(herdCounts.id, id), eq(herdCounts.farmId, farmId)))
    .returning({ id: herdCounts.id });
  return rows.length > 0;
}

/** Adds a milk record, or changes the one with `id`. False when there is no such record. */
export async function saveMilk(farmId: string, input: z.infer<typeof milkSave>, id?: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    // One save at a time per farm, so two can't both pass the overlap check.
    await tx.select({ id: farms.id }).from(farms).where(eq(farms.id, farmId)).for("update");
    const nearby = await tx
      .select({ recordedOn: milkRecords.recordedOn, days: milkRecords.days })
      .from(milkRecords)
      .where(
        and(
          eq(milkRecords.farmId, farmId),
          gte(milkRecords.recordedOn, firstDay(input)),
          lte(milkRecords.recordedOn, addDays(input.recordedOn, MAX_PICKUP_DAYS)),
          id ? ne(milkRecords.id, id) : undefined,
        ),
      );
    const clash = nearby.find((r) => overlaps(r, input));
    if (clash) {
      const covers = clash.days > 1 ? ` and covers ${clash.days} days` : "";
      throw new MilkOverlapError(`This overlaps the milk recorded on ${shortDate(clash.recordedOn)}${covers}. Edit that record, or change the date or days.`);
    }
    if (!id) {
      await tx.insert(milkRecords).values({ ...input, farmId });
      return true;
    }
    const rows = await tx
      .update(milkRecords)
      .set(input)
      .where(and(eq(milkRecords.id, id), eq(milkRecords.farmId, farmId)))
      .returning({ id: milkRecords.id });
    return rows.length > 0;
  });
}

export async function deleteMilk(farmId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(milkRecords)
    .where(and(eq(milkRecords.id, id), eq(milkRecords.farmId, farmId)))
    .returning({ id: milkRecords.id });
  return rows.length > 0;
}

/** Saves the milk price and feed cost from a day on, replacing ones already saved for that day. */
export async function saveDairyRate(farmId: string, input: z.infer<typeof dairyRateSave>) {
  const { startsOn, ...rate } = input;
  await db
    .insert(dairyRates)
    .values({ farmId, startsOn, ...rate })
    .onConflictDoUpdate({ target: [dairyRates.farmId, dairyRates.startsOn], set: rate });
}

export async function deleteDairyRate(farmId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(dairyRates)
    .where(and(eq(dairyRates.id, id), eq(dairyRates.farmId, farmId)))
    .returning({ id: dairyRates.id });
  return rows.length > 0;
}
