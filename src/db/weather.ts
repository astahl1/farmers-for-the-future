import { eq } from "drizzle-orm";
import { db } from "./index";
import { farms } from "./schema";

/** The farm's ZIP codes, as five digits: the one chosen for the weather, and the one in its address. */
export async function farmZips(farmId: string): Promise<{ chosen: string | null; profile: string | null }> {
  const [row] = await db.select({ chosen: farms.weatherZip, profile: farms.zip }).from(farms).where(eq(farms.id, farmId));
  return { chosen: row?.chosen ?? null, profile: row?.profile?.slice(0, 5) ?? null };
}

export async function saveWeatherZip(farmId: string, zip: string | null) {
  await db.update(farms).set({ weatherZip: zip }).where(eq(farms.id, farmId));
}
