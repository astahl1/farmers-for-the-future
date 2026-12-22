import { eq, sql } from "drizzle-orm";
import type { FarmFacts } from "@/lib/grants/programs";
import { db } from "./index";
import { fieldPlans, fields, seasons } from "./schema";

/** Mapped acres and every crop recorded or planned, for checking against grant rules. */
export async function farmFacts(farmId: string): Promise<FarmFacts> {
  const [[total], grown, planned] = await Promise.all([
    db.select({ acres: sql<string>`coalesce(sum(${fields.tillableAcres}), 0)` }).from(fields).where(eq(fields.farmId, farmId)),
    db.selectDistinct({ crop: seasons.crop }).from(seasons).innerJoin(fields, eq(fields.id, seasons.fieldId)).where(eq(fields.farmId, farmId)),
    db.selectDistinct({ crop: fieldPlans.crop }).from(fieldPlans).innerJoin(fields, eq(fields.id, fieldPlans.fieldId)).where(eq(fields.farmId, farmId)),
  ]);
  const crops = [...grown, ...planned].map((r) => r.crop).filter((c): c is string => !!c);
  return { acres: Number(total.acres), crops: [...new Set(crops)].sort() };
}
