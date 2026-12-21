import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { z } from "zod";
import { db } from "./index";
import { fields, inputApplications, laborEntries, products, seasons } from "./schema";
import type {
  FieldDetail,
  InputRow,
  LaborRow,
  ProductRow,
  SeasonDetail,
  fieldUpdate,
  inputCreate,
  laborCreate,
  seasonCreate,
  seasonUpdate,
} from "@/lib/records";
import { defaultYieldUnit } from "@/lib/records";

const num = (v: unknown) => (v == null ? null : Number(v));
const str = (v: number | null | undefined) => (v == null ? null : String(v));

/** Every lookup below is scoped to the farm, so ids from another farm read as not found. */

export async function getField(farmId: string, fieldId: string): Promise<FieldDetail | null> {
  const [f] = await db
    .select({ id: fields.id, name: fields.name, acres: fields.tillableAcres, landCost: fields.landCostPerAcre })
    .from(fields)
    .where(and(eq(fields.id, fieldId), eq(fields.farmId, farmId)));
  if (!f) return null;
  const s = await db
    .select({ id: seasons.id, year: seasons.year, crop: seasons.crop })
    .from(seasons)
    .where(eq(seasons.fieldId, fieldId))
    .orderBy(desc(seasons.year));
  return { id: f.id, name: f.name, acres: Number(f.acres), landCostPerAcre: num(f.landCost), seasons: s };
}

export async function updateField(farmId: string, fieldId: string, patch: z.infer<typeof fieldUpdate>) {
  const set: Partial<typeof fields.$inferInsert> = {};
  if (patch.name !== undefined) set.name = patch.name;
  if (patch.landCostPerAcre !== undefined) set.landCostPerAcre = str(patch.landCostPerAcre);
  if (patch.status !== undefined) set.status = patch.status;
  if (Object.keys(set).length === 0) return getField(farmId, fieldId);
  const rows = await db
    .update(fields)
    .set(set)
    .where(and(eq(fields.id, fieldId), eq(fields.farmId, farmId)))
    .returning({ id: fields.id });
  return rows.length ? getField(farmId, fieldId) : null;
}

/** The season row if it belongs to a field on this farm. */
async function ownedSeason(farmId: string, seasonId: string) {
  const [row] = await db
    .select({ season: seasons })
    .from(seasons)
    .innerJoin(fields, eq(fields.id, seasons.fieldId))
    .where(and(eq(seasons.id, seasonId), eq(fields.farmId, farmId)));
  return row?.season ?? null;
}

export class DuplicateSeasonError extends Error {}

export async function createSeason(farmId: string, fieldId: string, input: z.infer<typeof seasonCreate>) {
  const field = await getField(farmId, fieldId);
  if (!field) return null;
  if (field.seasons.some((s) => s.year === input.year))
    throw new DuplicateSeasonError(`${field.name} already has a ${input.year} season.`);
  const [row] = await db
    .insert(seasons)
    .values({ fieldId, year: input.year, crop: input.crop, yieldUnit: defaultYieldUnit(input.crop) })
    .returning({ id: seasons.id });
  return getSeason(farmId, row.id);
}

export async function getSeason(farmId: string, seasonId: string): Promise<SeasonDetail | null> {
  const s = await ownedSeason(farmId, seasonId);
  if (!s) return null;
  const [inputs, labor] = await Promise.all([
    db.select().from(inputApplications).where(eq(inputApplications.seasonId, seasonId)).orderBy(asc(inputApplications.appliedOn), asc(inputApplications.productName)),
    db.select().from(laborEntries).where(eq(laborEntries.seasonId, seasonId)).orderBy(asc(laborEntries.performedOn), asc(laborEntries.operation)),
  ]);
  return {
    id: s.id,
    fieldId: s.fieldId,
    year: s.year,
    crop: s.crop,
    variety: s.variety,
    plantingDate: s.plantingDate,
    harvestDate: s.harvestDate,
    yieldPerAcre: num(s.yieldBuPerAcre),
    pricePerUnit: num(s.salePricePerBu),
    yieldUnit: s.yieldUnit,
    notes: s.notes,
    inputs: inputs.map(toInputRow),
    labor: labor.map(toLaborRow),
  };
}

export async function updateSeason(farmId: string, seasonId: string, patch: z.infer<typeof seasonUpdate>) {
  if (!(await ownedSeason(farmId, seasonId))) return null;
  const set: Partial<typeof seasons.$inferInsert> = {};
  if (patch.crop !== undefined) set.crop = patch.crop;
  if (patch.variety !== undefined) set.variety = patch.variety || null;
  if (patch.plantingDate !== undefined) set.plantingDate = patch.plantingDate || null;
  if (patch.harvestDate !== undefined) set.harvestDate = patch.harvestDate || null;
  if (patch.yieldPerAcre !== undefined) set.yieldBuPerAcre = str(patch.yieldPerAcre);
  if (patch.pricePerUnit !== undefined) set.salePricePerBu = str(patch.pricePerUnit);
  if (patch.yieldUnit !== undefined) set.yieldUnit = patch.yieldUnit;
  if (patch.notes !== undefined) set.notes = patch.notes || null;
  if (Object.keys(set).length) await db.update(seasons).set(set).where(eq(seasons.id, seasonId));
  return getSeason(farmId, seasonId);
}

export async function deleteSeason(farmId: string, seasonId: string) {
  if (!(await ownedSeason(farmId, seasonId))) return false;
  await db.delete(seasons).where(eq(seasons.id, seasonId));
  return true;
}

const toInputRow = (r: typeof inputApplications.$inferSelect): InputRow => ({
  id: r.id,
  appliedOn: r.appliedOn,
  category: r.category,
  productName: r.productName,
  rate: Number(r.rate),
  unit: r.unit,
  unitCost: Number(r.unitCost),
  acresApplied: Number(r.acresApplied),
});

const toLaborRow = (r: typeof laborEntries.$inferSelect): LaborRow => ({
  id: r.id,
  performedOn: r.performedOn,
  operation: r.operation,
  hours: Number(r.hours),
  hourlyRate: Number(r.hourlyRate),
  customCost: Number(r.customCost),
});

export async function addInput(farmId: string, seasonId: string, input: z.infer<typeof inputCreate>) {
  if (!(await ownedSeason(farmId, seasonId))) return null;
  // Remember the product and its latest price so the next entry fills itself in.
  const [product] = await db
    .insert(products)
    .values({ farmId, name: input.productName, category: input.category, unit: input.unit, defaultUnitCost: String(input.unitCost) })
    .onConflictDoUpdate({
      target: [products.farmId, products.name, products.category],
      set: { unit: input.unit, defaultUnitCost: String(input.unitCost) },
    })
    .returning({ id: products.id });
  const [row] = await db
    .insert(inputApplications)
    .values({
      seasonId,
      appliedOn: input.appliedOn || null,
      category: input.category,
      productId: product.id,
      productName: input.productName,
      rate: String(input.rate),
      unit: input.unit,
      unitCost: String(input.unitCost),
      acresApplied: String(input.acresApplied),
    })
    .returning();
  return toInputRow(row);
}

export async function deleteInput(farmId: string, inputId: string) {
  const rows = await db
    .delete(inputApplications)
    .where(
      and(
        eq(inputApplications.id, inputId),
        sql`${inputApplications.seasonId} IN (SELECT s.id FROM seasons s JOIN fields f ON f.id = s.field_id WHERE f.farm_id = ${farmId})`,
      ),
    )
    .returning({ id: inputApplications.id });
  return rows.length > 0;
}

export async function addLabor(farmId: string, seasonId: string, input: z.infer<typeof laborCreate>) {
  if (!(await ownedSeason(farmId, seasonId))) return null;
  const [row] = await db
    .insert(laborEntries)
    .values({
      seasonId,
      performedOn: input.performedOn || null,
      operation: input.operation,
      hours: String(input.hours),
      hourlyRate: String(input.hourlyRate),
      customCost: String(input.customCost),
    })
    .returning();
  return toLaborRow(row);
}

export async function deleteLabor(farmId: string, laborId: string) {
  const rows = await db
    .delete(laborEntries)
    .where(
      and(
        eq(laborEntries.id, laborId),
        sql`${laborEntries.seasonId} IN (SELECT s.id FROM seasons s JOIN fields f ON f.id = s.field_id WHERE f.farm_id = ${farmId})`,
      ),
    )
    .returning({ id: laborEntries.id });
  return rows.length > 0;
}

export async function listProducts(farmId: string): Promise<ProductRow[]> {
  const rows = await db
    .select()
    .from(products)
    .where(sql`${products.farmId} = ${farmId} OR ${products.farmId} IS NULL`)
    .orderBy(asc(products.name));
  return rows.map((p) => ({ id: p.id, name: p.name, category: p.category, unit: p.unit, unitCost: num(p.defaultUnitCost) }));
}
