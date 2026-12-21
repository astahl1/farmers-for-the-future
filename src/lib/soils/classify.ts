import { acresOf, type PolygonGeometry } from "@/lib/geo";

/** One soil map unit's piece of a field, as the soil survey describes it. */
export interface SoilPiece {
  mukey: string;
  name: string;
  /** Drainage class of the dominant soil, e.g. "Poorly drained". */
  drainage: string | null;
  /** Percent of the map unit that is hydric (wetland) soil. */
  hydricPct: number | null;
  /** Flooding frequency, dominant condition, e.g. "None", "Occasional". */
  flooding: string | null;
  /** Percent of the map unit with ponding. */
  pondingPct: number | null;
  geometry: PolygonGeometry;
}

/** 0 = not wet; 1 = sometimes wet; 2 = wet; 3 = very wet. */
export type Wetness = 0 | 1 | 2 | 3;

const DRAINAGE_WETNESS: Record<string, Wetness> = {
  "somewhat poorly drained": 1,
  "poorly drained": 2,
  "very poorly drained": 3,
};
const WET_FLOODING = new Set(["frequent", "very frequent", "occasional"]);

export const WETNESS_LABEL: Record<Wetness, string> = {
  0: "Drains well",
  1: "Wet in spring",
  2: "Often wet",
  3: "Very wet",
};

export function wetnessOf(p: Pick<SoilPiece, "drainage" | "hydricPct" | "flooding" | "pondingPct">): Wetness {
  let w: Wetness = DRAINAGE_WETNESS[(p.drainage ?? "").toLowerCase()] ?? 0;
  if ((p.hydricPct ?? 0) >= 66 && w < 2) w = 2;
  if (((p.pondingPct ?? 0) >= 50 || WET_FLOODING.has((p.flooding ?? "").toLowerCase())) && w < 2) w = 2;
  return w;
}

export interface SoilUnit extends Omit<SoilPiece, "geometry"> {
  wetness: Wetness;
  acres: number;
  /** Share of the field, 0-100. */
  pct: number;
  geometry: PolygonGeometry;
}

export interface SoilSummary {
  units: SoilUnit[];
  fieldAcres: number;
  /** Acres rated "often wet" or "very wet". */
  wetAcres: number;
  /** Acres rated "wet in spring". */
  dampAcres: number;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Merge pieces by map unit, measure them, and sort wettest and largest first. */
export function summarizeSoils(fieldAcres: number, pieces: SoilPiece[]): SoilSummary {
  const byKey = new Map<string, SoilUnit>();
  for (const p of pieces) {
    const acres = acresOf(p.geometry);
    if (acres < 0.05) continue; // slivers from clipping along the edge
    const prev = byKey.get(p.mukey);
    if (prev) {
      prev.acres += acres;
      prev.geometry = merge(prev.geometry, p.geometry);
    } else byKey.set(p.mukey, { ...p, wetness: wetnessOf(p), acres, pct: 0 });
  }
  const units = [...byKey.values()]
    .map((u) => ({ ...u, acres: r1(u.acres), pct: fieldAcres > 0 ? Math.round((u.acres / fieldAcres) * 100) : 0 }))
    .sort((a, b) => b.wetness - a.wetness || b.acres - a.acres);
  const sum = (f: (u: SoilUnit) => boolean) => r1(units.filter(f).reduce((a, u) => a + u.acres, 0));
  return { units, fieldAcres: r1(fieldAcres), wetAcres: sum((u) => u.wetness >= 2), dampAcres: sum((u) => u.wetness === 1) };
}

function merge(a: PolygonGeometry, b: PolygonGeometry): PolygonGeometry {
  const parts = (g: PolygonGeometry) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
  return { type: "MultiPolygon", coordinates: [...parts(a), ...parts(b)] };
}
