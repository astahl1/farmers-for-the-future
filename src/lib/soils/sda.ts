import type { PolygonGeometry } from "@/lib/geo";
import type { SoilPiece } from "./classify";
import { polygonsFromWkt, toWkt } from "./wkt";

/** USDA NRCS Soil Data Access (SSURGO), public and free. */
const SDA_URL = "https://SDMDataAccess.sc.egov.usda.gov/Tabular/post.rest";

export class SoilLookupError extends Error {}

/**
 * SQL that clips every soil map unit polygon to the field and returns its
 * drainage, hydric, flooding and ponding ratings (muaggatt: one row per map
 * unit, dominant condition).
 */
export function soilQuery(field: PolygonGeometry): string {
  const wkt = toWkt(field);
  // The WKT is built from numbers only; refuse anything else before it goes into SQL.
  if (!/^[A-Z]+ [()0-9.,\s-]+$/.test(wkt)) throw new SoilLookupError("Invalid field shape.");
  return `
DECLARE @aoi geometry = geometry::STGeomFromText('${wkt}', 4326).MakeValid();
SELECT mp.mukey, mu.muname, ma.drclassdcd, ma.hydclprs, ma.flodfreqdcd, ma.pondfreqprs,
       mp.mupolygongeo.STIntersection(@aoi).STAsText() AS wkt
FROM mupolygon mp
JOIN mapunit mu ON mu.mukey = mp.mukey
LEFT JOIN muaggatt ma ON ma.mukey = mp.mukey
WHERE mp.mupolygongeo.STIntersects(@aoi) = 1`;
}

type Row = (string | null)[];

/** Rows from a JSON+COLUMNNAME response: { Table: [[names...], [values...], ...] }. */
export function piecesFromSda(json: unknown): SoilPiece[] {
  const table = Array.isArray(json) ? json : (json as { Table?: Row[] } | null)?.Table;
  if (!table || table.length < 2) return [];
  const [header, ...rows] = table as Row[];
  const col = (name: string) => header.findIndex((h) => String(h).toLowerCase() === name);
  const idx = {
    mukey: col("mukey"),
    name: col("muname"),
    drainage: col("drclassdcd"),
    hydric: col("hydclprs"),
    flood: col("flodfreqdcd"),
    pond: col("pondfreqprs"),
    wkt: col("wkt"),
  };
  const num = (v: string | null | undefined) => (v == null || v === "" ? null : Number(v));
  return rows.flatMap((r) => {
    const geometry = polygonsFromWkt(String(r[idx.wkt] ?? ""));
    if (!geometry) return [];
    return [
      {
        mukey: String(r[idx.mukey]),
        name: String(r[idx.name] ?? "Unnamed soil"),
        drainage: r[idx.drainage] || null,
        hydricPct: num(r[idx.hydric]),
        flooding: r[idx.flood] || null,
        pondingPct: num(r[idx.pond]),
        geometry,
      },
    ];
  });
}

export async function fetchSoilPieces(field: PolygonGeometry): Promise<SoilPiece[]> {
  const res = await fetch(SDA_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ query: soilQuery(field), format: "JSON+COLUMNNAME" }),
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!res) throw new SoilLookupError("The USDA soil survey couldn't be reached. Try again in a minute.");
  const text = await res.text();
  if (!res.ok) throw new SoilLookupError("The USDA soil survey returned an error for this field.");
  // An area with no soil data comes back as an empty body or {}.
  if (!text.trim()) return [];
  try {
    return piecesFromSda(JSON.parse(text));
  } catch {
    throw new SoilLookupError("The USDA soil survey sent a response we couldn't read.");
  }
}
