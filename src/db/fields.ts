import { asc, eq, sql } from "drizzle-orm";
import { db } from "./index";
import { fields } from "./schema";
import type { PolygonGeometry } from "@/lib/geo";
import { SQ_METERS_PER_ACRE } from "@/lib/geo";

export interface FieldSummary {
  id: string;
  name: string;
  acres: number;
  geometry: PolygonGeometry;
}

export async function listFields(farmId: string): Promise<FieldSummary[]> {
  const rows = await db
    .select({
      id: fields.id,
      name: fields.name,
      acres: fields.tillableAcres,
      geojson: sql<string>`ST_AsGeoJSON(${fields.boundary}, 7)`,
    })
    .from(fields)
    .where(eq(fields.farmId, farmId))
    .orderBy(asc(fields.name));
  return rows.map((r) => ({ id: r.id, name: r.name, acres: Number(r.acres), geometry: JSON.parse(r.geojson) }));
}

export async function createField(farmId: string, name: string, geometry: PolygonGeometry): Promise<FieldSummary> {
  // Repair self-intersections from hand drawing and keep only the polygon parts.
  const geom = sql`ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(geometry)}), 4326)), 3))`;
  const [row] = await db
    .insert(fields)
    .values({
      farmId,
      name,
      boundary: geom as unknown as string,
      tillableAcres: sql`round((ST_Area(${geom}::geography) / ${SQ_METERS_PER_ACRE})::numeric, 2)` as unknown as string,
    })
    .returning({
      id: fields.id,
      name: fields.name,
      acres: fields.tillableAcres,
      geojson: sql<string>`ST_AsGeoJSON(${fields.boundary}, 7)`,
    });
  return { id: row.id, name: row.name, acres: Number(row.acres), geometry: JSON.parse(row.geojson) };
}

export async function deleteField(farmId: string, id: string): Promise<boolean> {
  const rows = await db
    .delete(fields)
    .where(sql`${fields.id} = ${id} AND ${fields.farmId} = ${farmId}`)
    .returning({ id: fields.id });
  return rows.length > 0;
}

/** The middle of the farm's fields, or null when none are mapped yet. */
export async function farmCenter(farmId: string): Promise<{ lat: number; lon: number } | null> {
  const [row] = await db
    .select({
      lat: sql<number | null>`ST_Y(ST_Centroid(ST_Collect(${fields.boundary})))`,
      lon: sql<number | null>`ST_X(ST_Centroid(ST_Collect(${fields.boundary})))`,
    })
    .from(fields)
    .where(eq(fields.farmId, farmId));
  return row?.lat == null || row.lon == null ? null : { lat: Number(row.lat), lon: Number(row.lon) };
}
