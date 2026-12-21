import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "./index";
import { fieldPlans, fields, plannedSprays, seasons } from "./schema";
import { planningYear, statusFromDates, type FarmPlans, type FieldPlan, type SeedUnit, type SprayCategory } from "@/lib/plans";

const num = (v: string | null) => (v == null ? null : Number(v));
const str = (v: number | null) => (v == null ? null : String(v));

/** Today's date where the farms are (the pilot is New York only), not in UTC. */
const farmToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

export async function farmPlans(farmId: string, askedYear?: number): Promise<FarmPlans> {
  const today = farmToday();
  const year = askedYear ?? planningYear(today);

  const [fieldRows, planRows, seasonRows] = await Promise.all([
    db
      .select({ id: fields.id, name: fields.name, acres: fields.tillableAcres, status: fields.status })
      .from(fields)
      .where(eq(fields.farmId, farmId))
      .orderBy(asc(fields.name)),
    db
      .select({ plan: fieldPlans })
      .from(fieldPlans)
      .innerJoin(fields, eq(fields.id, fieldPlans.fieldId))
      .where(eq(fields.farmId, farmId)),
    db
      .select({ fieldId: seasons.fieldId, year: seasons.year, plantingDate: seasons.plantingDate, harvestDate: seasons.harvestDate })
      .from(seasons)
      .innerJoin(fields, eq(fields.id, seasons.fieldId))
      .where(eq(fields.farmId, farmId)),
  ]);

  const plans = planRows.map((r) => r.plan);
  const shown = plans.filter((p) => p.year === year);
  const sprays = shown.length
    ? await db
        .select()
        .from(plannedSprays)
        .where(inArray(plannedSprays.planId, shown.map((p) => p.id)))
        .orderBy(sql`${plannedSprays.sprayOn} ASC NULLS LAST`, asc(plannedSprays.productName))
    : [];

  const thisYear = Number(today.slice(0, 4));
  const years = [...new Set([thisYear, thisYear + 1, year, ...plans.map((p) => p.year)])].sort((a, b) => b - a);

  return {
    year,
    years,
    fields: fieldRows.map((f) => {
      const autoStatus = statusFromDates(
        today,
        seasonRows
          .filter((s) => s.fieldId === f.id)
          .map((s) => ({ ...s, expectedHarvest: plans.find((p) => p.fieldId === f.id && p.year === s.year)?.harvestDate ?? null })),
      );
      const p = shown.find((x) => x.fieldId === f.id);
      return {
        fieldId: f.id,
        fieldName: f.name,
        acres: Number(f.acres),
        status: f.status ?? autoStatus,
        autoStatus,
        statusSet: f.status != null,
        plan: p ? toPlan(p, sprays.filter((s) => s.planId === p.id)) : null,
      };
    }),
  };
}

const toPlan = (p: typeof fieldPlans.$inferSelect, sprays: (typeof plannedSprays.$inferSelect)[]): FieldPlan => ({
  year: p.year,
  crop: p.crop,
  variety: p.variety,
  plantingDate: p.plantingDate,
  plantingCostPerAcre: num(p.plantingCostPerAcre),
  seedRate: num(p.seedRate),
  seedUnit: p.seedUnit as SeedUnit,
  seedPerBag: num(p.seedPerBag),
  seedBagCost: num(p.seedBagCost),
  harvestDate: p.harvestDate,
  harvestCostPerAcre: num(p.harvestCostPerAcre),
  notes: p.notes,
  sprays: sprays.map((s) => ({
    sprayOn: s.sprayOn,
    category: s.category as SprayCategory,
    productName: s.productName,
    rate: num(s.rate),
    unit: s.unit,
    unitCost: num(s.unitCost),
    applicationCostPerAcre: num(s.applicationCostPerAcre),
    acres: num(s.acres),
  })),
});

const ownsField = async (farmId: string, fieldId: string) =>
  (await db.select({ id: fields.id }).from(fields).where(and(eq(fields.id, fieldId), eq(fields.farmId, farmId)))).length > 0;

/** Saves the whole plan, replacing any earlier one for that year. False if the field isn't on this farm. */
export async function savePlan(farmId: string, fieldId: string, plan: FieldPlan): Promise<boolean> {
  if (!(await ownsField(farmId, fieldId))) return false;
  const values = {
    crop: plan.crop,
    variety: plan.variety,
    plantingDate: plan.plantingDate,
    plantingCostPerAcre: str(plan.plantingCostPerAcre),
    seedRate: str(plan.seedRate),
    seedUnit: plan.seedUnit,
    seedPerBag: str(plan.seedPerBag),
    seedBagCost: str(plan.seedBagCost),
    harvestDate: plan.harvestDate,
    harvestCostPerAcre: str(plan.harvestCostPerAcre),
    notes: plan.notes,
  };
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(fieldPlans)
      .values({ fieldId, year: plan.year, ...values })
      .onConflictDoUpdate({ target: [fieldPlans.fieldId, fieldPlans.year], set: values })
      .returning({ id: fieldPlans.id });
    await tx.delete(plannedSprays).where(eq(plannedSprays.planId, row.id));
    if (plan.sprays.length)
      await tx.insert(plannedSprays).values(
        plan.sprays.map((s) => ({
          planId: row.id,
          sprayOn: s.sprayOn,
          category: s.category,
          productName: s.productName,
          rate: str(s.rate),
          unit: s.unit,
          unitCost: str(s.unitCost),
          applicationCostPerAcre: str(s.applicationCostPerAcre),
          acres: str(s.acres),
        })),
      );
  });
  return true;
}

export async function deletePlan(farmId: string, fieldId: string, year: number): Promise<boolean> {
  if (!(await ownsField(farmId, fieldId))) return false;
  const rows = await db
    .delete(fieldPlans)
    .where(and(eq(fieldPlans.fieldId, fieldId), eq(fieldPlans.year, year)))
    .returning({ id: fieldPlans.id });
  return rows.length > 0;
}
