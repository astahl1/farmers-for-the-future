import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "./index";
import { fields, seasons } from "./schema";
import { SQ_METERS_PER_ACRE } from "@/lib/geo";

export interface PlantingField {
  id: string;
  name: string;
  acres: number;
  lat: number;
  lon: number;
  /** The crop on the field's season for `year`, if one is entered. */
  plannedCrop: string | null;
}

/** Each field with a point inside it and the crop planned for `year`. */
export async function plantingFields(farmId: string, year: number): Promise<PlantingField[]> {
  const rows = await db
    .select({
      id: fields.id,
      name: fields.name,
      sqm: sql<number>`ST_Area(${fields.boundary}::geography)`,
      lat: sql<number>`ST_Y(ST_PointOnSurface(${fields.boundary}))`,
      lon: sql<number>`ST_X(ST_PointOnSurface(${fields.boundary}))`,
      plannedCrop: seasons.crop,
    })
    .from(fields)
    .leftJoin(seasons, and(eq(seasons.fieldId, fields.id), eq(seasons.year, year)))
    .where(eq(fields.farmId, farmId))
    .orderBy(asc(fields.name));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    acres: Math.round((Number(r.sqm) / SQ_METERS_PER_ACRE) * 10) / 10,
    lat: Number(r.lat),
    lon: Number(r.lon),
    plannedCrop: r.plannedCrop,
  }));
}
