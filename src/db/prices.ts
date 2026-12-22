import { and, eq } from "drizzle-orm";
import { db } from "./index";
import { isMissingTable } from "./dashboard";
import { priceChoices } from "./schema";
import { defaultCommodities, knownCommodities, type CommodityId } from "@/lib/prices/prices";
import type { Account } from "./users";

/** The commodities this person wants to see for the farm being shown, or the ones that suit its type. */
export async function getCommodities({ userId, farmId, farmType }: Account): Promise<CommodityId[]> {
  try {
    const [row] = await db
      .select({ commodities: priceChoices.commodities })
      .from(priceChoices)
      .where(and(eq(priceChoices.userId, userId), eq(priceChoices.farmId, farmId)));
    return row ? knownCommodities(row.commodities) : defaultCommodities(farmType);
  } catch (e) {
    if (isMissingTable(e)) return defaultCommodities(farmType);
    throw e;
  }
}

export async function saveCommodities({ userId, farmId }: Account, commodities: CommodityId[]) {
  await db
    .insert(priceChoices)
    .values({ userId, farmId, commodities })
    .onConflictDoUpdate({ target: [priceChoices.userId, priceChoices.farmId], set: { commodities, updatedAt: new Date() } });
}
