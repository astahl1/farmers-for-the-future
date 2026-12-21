import type { PolygonGeometry } from "@/lib/geo";
import type { SoilPiece } from "./classify";
import { polygonsFromWkt, toWkt } from "./wkt";

/** USDA NRCS Soil Data Access (SSURGO), public and free. */
const SDA_URL = "https://SDMDataAccess.sc.egov.usda.gov/Tabular/post.rest";

export class SoilLookupError extends Error {
  constructor(
    message: string,
    /** What the service said, for troubleshooting. */
    readonly detail?: string,
  ) {
    super(message);
  }
}

const COLUMNS = "mu.muname, ma.drclassdcd, ma.hydclprs, ma.flodfreqdcd, ma.pondfreqprs";

function fieldWkt(field: PolygonGeometry): string {
  const wkt = toWkt(field);
  // The WKT is built from numbers only; refuse anything else before it goes into SQL.
  if (!/^[A-Z]+ [()0-9.,\s-]+$/.test(wkt)) throw new SoilLookupError("Invalid field shape.");
  return wkt;
}

/**
 * SQL that clips every soil map unit polygon to the field and returns its
 * drainage, hydric, flooding and ponding ratings (muaggatt: one row per map
 * unit, dominant condition). Uses Soil Data Access's own macros, which is how
 * its documentation declares variables and clips map units.
 */
export function soilQuery(field: PolygonGeometry): string {
  return `~DeclareGeometry(@aoi)~
select @aoi = geometry::STGeomFromText('${fieldWkt(field)}', 4326).MakeValid()
~DeclareIdGeomTable(@clipped)~
~GetClippedMapunits(@aoi,polygon,geo,@clipped)~
select c.id as mukey, ${COLUMNS}, c.geom.STAsText() as wkt
from @clipped c
join mapunit mu on mu.mukey = c.id
left join muaggatt ma on ma.mukey = c.id`;
}

/** The same lookup in plain SQL, tried if the macro version is refused. */
export function soilQueryPlain(field: PolygonGeometry): string {
  return `DECLARE @aoi geometry = geometry::STGeomFromText('${fieldWkt(field)}', 4326).MakeValid();
SELECT mp.mukey, ${COLUMNS}, mp.mupolygongeo.STIntersection(@aoi).STAsText() AS wkt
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

async function runQuery(
  query: string,
  encoding: "json" | "form",
): Promise<{ ok: true; json: unknown } | { ok: false; detail: string }> {
  const format = "JSON+COLUMNNAME";
  const res = await fetch(SDA_URL, {
    method: "POST",
    headers: { "Content-Type": encoding === "json" ? "application/json" : "application/x-www-form-urlencoded" },
    body: encoding === "json" ? JSON.stringify({ query, format }) : new URLSearchParams({ QUERY: query, FORMAT: format }),
    signal: AbortSignal.timeout(25_000),
  }).catch((e: Error) => ({ error: e }));
  if ("error" in res) return { ok: false, detail: `network: ${res.error.message}` };
  const text = await res.text();
  if (!res.ok) return { ok: false, detail: `HTTP ${res.status}: ${text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300)}` };
  // An area with no soil data comes back as an empty body or {}.
  if (!text.trim()) return { ok: true, json: {} };
  try {
    return { ok: true, json: JSON.parse(text) };
  } catch {
    return { ok: false, detail: `unreadable response: ${text.slice(0, 200)}` };
  }
}

export async function fetchSoilPieces(field: PolygonGeometry): Promise<SoilPiece[]> {
  const details: string[] = [];
  // The service documents both macros and plain SQL, and both JSON and form posts; try the likeliest first.
  const attempts = [
    [soilQuery(field), "json"],
    [soilQueryPlain(field), "json"],
    [soilQuery(field), "form"],
  ] as const;
  for (const [query, encoding] of attempts) {
    const r = await runQuery(query, encoding);
    if (r.ok) return piecesFromSda(r.json);
    details.push(r.detail);
    // A network failure won't be fixed by rephrasing the query.
    if (r.detail.startsWith("network:")) break;
  }
  console.error("Soil Data Access failed:", details.join(" | "));
  throw new SoilLookupError("The USDA soil survey returned an error for this field.", details[details.length - 1]);
}
