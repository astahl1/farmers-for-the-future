import { polygonGeometry, type PolygonGeometry } from "@/lib/geo";

/** Tax map IDs are written with dashes, dots or spaces; compare on letters and digits only. */
export const normalizeApn = (apn: string) => apn.replace(/[^0-9a-z]/gi, "").toUpperCase();

/** "Story County" -> "story", "St. Louis" -> "st-louis" (Regrid path style). */
export const countySlug = (county: string) =>
  county
    .toLowerCase()
    .replace(/\b(county|parish|borough)\b/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export function toNumber(v: unknown): number | null {
  const n = typeof v === "string" ? Number(v.replace(/,/g, "")) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function toText(v: unknown): string | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const s = String(v).trim();
  return s ? s : null;
}

export function toGeometry(v: unknown): PolygonGeometry | null {
  const r = polygonGeometry.safeParse(v);
  return r.success ? r.data : null;
}
