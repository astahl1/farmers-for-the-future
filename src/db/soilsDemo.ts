import { sql } from "drizzle-orm";
import { db } from "./index";
import type { PolygonGeometry } from "@/lib/geo";
import type { SoilPiece } from "@/lib/soils/classify";

const DEMO_SOILS = [
  { mukey: "demo-1", name: "Honeoye silt loam, 3 to 8 percent slopes", drainage: "Well drained", hydricPct: 0, flooding: "None", pondingPct: 0 },
  { mukey: "demo-2", name: "Ovid silt loam, 0 to 3 percent slopes", drainage: "Somewhat poorly drained", hydricPct: 5, flooding: "None", pondingPct: 0 },
  { mukey: "demo-3", name: "Lyons silt loam, 0 to 3 percent slopes", drainage: "Poorly drained", hydricPct: 90, flooding: "None", pondingPct: 50 },
];

/**
 * Made-up soils for trying the feature offline (SOIL_DEMO_DATA=1): the field is
 * cut into three east-west bands, from well drained in the north to poorly
 * drained in the south. PostGIS does the clipping.
 */
export async function demoSoilPieces(field: PolygonGeometry): Promise<SoilPiece[]> {
  const rows = await db.execute<{ i: number; geojson: string | null }>(sql`
    WITH f AS (SELECT ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(field)}), 4326)) AS g),
    b AS (SELECT ST_XMin(g) x0, ST_XMax(g) x1, ST_YMin(g) y0, ST_YMax(g) y1, g FROM f)
    SELECT i, ST_AsGeoJSON(ST_CollectionExtract(ST_Intersection(g,
      ST_MakeEnvelope(x0, y1 - (y1 - y0) * (i + 1) / 3.0, x1, y1 - (y1 - y0) * i / 3.0, 4326)), 3), 7) AS geojson
    FROM b, generate_series(0, 2) AS i`);
  return rows.flatMap((r) => {
    if (!r.geojson) return [];
    const geometry = JSON.parse(r.geojson) as PolygonGeometry;
    if (!geometry.coordinates.length) return [];
    return [{ ...DEMO_SOILS[r.i], geometry }];
  });
}
