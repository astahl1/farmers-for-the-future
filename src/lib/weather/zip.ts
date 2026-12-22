import { z } from "zod";

/**
 * ZIP codes and where they are, from the Census Bureau's ZIP Code Tabulation
 * Areas (free, no key). ZIP codes that only cover PO boxes aren't in it.
 */
const LAYER = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1/query";

export interface Point {
  lat: number;
  lon: number;
}

export class ZipLookupError extends Error {}

/** The ZIP code to use for the weather; null goes back to the one in the profile. */
export const weatherZipSave = z.object({
  zip: z.string().trim().regex(/^\d{5}$/, "Enter a 5-digit ZIP code.").nullable(),
});

interface ZctaResponse {
  error?: { message?: string };
  features?: { attributes?: { ZCTA5?: unknown; INTPTLAT?: unknown; INTPTLON?: unknown } }[];
}

/** The attributes of the one area in an answer, or null unless there is exactly one. */
function onlyArea(json: ZctaResponse) {
  if (json.error) throw new ZipLookupError(`ZIP code lookup refused: ${json.error.message}`);
  return json.features?.length === 1 ? (json.features[0].attributes ?? null) : null;
}

export function zipFromTigerweb(json: ZctaResponse): string | null {
  const zip = onlyArea(json)?.ZCTA5;
  return typeof zip === "string" && /^\d{5}$/.test(zip) ? zip : null;
}

/** The point inside the area that the Census Bureau picked; it is sent as text, like "-077.1407530". */
export function pointFromTigerweb(json: ZctaResponse): Point | null {
  const area = onlyArea(json);
  const lat = parseFloat(String(area?.INTPTLAT));
  const lon = parseFloat(String(area?.INTPTLON));
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

async function query(params: Record<string, string>): Promise<ZctaResponse> {
  const url = new URL(LAYER);
  url.search = new URLSearchParams({ ...params, outFields: "ZCTA5,INTPTLAT,INTPTLON", returnGeometry: "false", f: "json" }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(5_000) }).catch(() => null);
  if (!res?.ok) throw new ZipLookupError(`ZIP code lookup failed (${res?.status ?? "no answer"})`);
  return res.json();
}

const MAX_CACHED = 1000;

/** Remembers answers, since ZIP codes hardly ever move, but not failures. */
function remember<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit;
  if (cache.size >= MAX_CACHED) cache.clear();
  const value = load();
  cache.set(key, value);
  value.catch(() => cache.delete(key));
  return value;
}

const points = new Map<string, Promise<Point | null>>();
const zips = new Map<string, Promise<string | null>>();

/** Where a 5-digit ZIP code is, or null if there is no such area. Throws ZipLookupError when it can't be looked up. */
export const pointForZip = (zip: string): Promise<Point | null> =>
  remember(points, zip, async () => pointFromTigerweb(await query({ where: `ZCTA5='${zip.replace(/\D/g, "")}'` })));

/** The ZIP code a point falls in, or null if none. Throws ZipLookupError when it can't be looked up. */
export const zipAt = ({ lat, lon }: Point): Promise<string | null> =>
  remember(zips, `${lat.toFixed(4)},${lon.toFixed(4)}`, async () =>
    zipFromTigerweb(
      await query({
        geometry: `${lon},${lat}`,
        geometryType: "esriGeometryPoint",
        inSR: "4326",
        spatialRel: "esriSpatialRelIntersects",
      }),
    ),
  );
