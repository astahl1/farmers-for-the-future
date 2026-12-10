import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "./index";
import { fields, inputApplications, laborEntries, seasons } from "./schema";
import { summarizeFarm, type FarmSummary, type FieldYear } from "@/lib/farmSummary";

/** Crop years that have at least one season on this farm, newest first. */
export async function farmYears(farmId: string): Promise<number[]> {
  const rows = await db
    .selectDistinct({ year: seasons.year })
    .from(seasons)
    .innerJoin(fields, eq(fields.id, seasons.fieldId))
    .where(eq(fields.farmId, farmId))
    .orderBy(desc(seasons.year));
  return rows.map((r) => r.year);
}

export async function farmSummary(farmId: string, year: number): Promise<FarmSummary> {
  const rows = await db
    .select({ field: fields, season: seasons })
    .from(fields)
    .leftJoin(seasons, and(eq(seasons.fieldId, fields.id), eq(seasons.year, year)))
    .where(eq(fields.farmId, farmId))
    .orderBy(asc(fields.name));

  const seasonIds = rows.flatMap((r) => (r.season ? [r.season.id] : []));
  const [inputs, labor] = seasonIds.length
    ? await Promise.all([
        db.select().from(inputApplications).where(inArray(inputApplications.seasonId, seasonIds)),
        db.select().from(laborEntries).where(inArray(laborEntries.seasonId, seasonIds)),
      ])
    : [[], []];

  const items: FieldYear[] = rows.map(({ field: f, season: s }) => ({
    fieldId: f.id,
    fieldName: f.name,
    acres: Number(f.tillableAcres),
    landCostPerAcre: f.landCostPerAcre == null ? null : Number(f.landCostPerAcre),
    season: s
      ? {
          id: s.id,
          crop: s.crop,
          yieldPerAcre: s.yieldBuPerAcre == null ? null : Number(s.yieldBuPerAcre),
          pricePerUnit: s.salePricePerBu == null ? null : Number(s.salePricePerBu),
          yieldUnit: s.yieldUnit,
          inputs: inputs
            .filter((i) => i.seasonId === s.id)
            .map((i) => ({ category: i.category, rate: Number(i.rate), unitCost: Number(i.unitCost), acresApplied: Number(i.acresApplied) })),
          labor: labor
            .filter((l) => l.seasonId === s.id)
            .map((l) => ({ hours: Number(l.hours), hourlyRate: Number(l.hourlyRate), customCost: Number(l.customCost) })),
        }
      : null,
  }));
  return summarizeFarm(year, items);
}
