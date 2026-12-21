import { normalizeApn, toGeometry, toNumber, toText } from "./normalize";
import { ParcelLookupError, type ParcelArea, type ParcelProvider, type ParcelResult } from "./types";

/**
 * New York State's free statewide tax parcel layer (NYS GIS Program Office).
 * It holds only the counties that agreed to share their data; others must be
 * added from the county's own GIS (see counties.ts).
 * Moved to nysgeohub.ny.gov in 2026; the old gisservices.its.ny.gov address now answers 500.
 */
export const NYS_PARCELS_URL =
  "https://nysgeohub.ny.gov/arcgis/rest/services/Parcels/NYS_Tax_Parcels_Public/FeatureServer/1";
/** Where the layer lived until 2026; tried only if the new address fails. */
export const NYS_PARCELS_OLD_URL =
  "https://gisservices.its.ny.gov/arcgis/rest/services/NYS_Tax_Parcels_Public/FeatureServer/1";

/** Counties in the public statewide layer, per its 2026 description (2025 data). */
export const NYS_PUBLIC_COUNTIES = [
  "Albany", "Cayuga", "Chautauqua", "Cortland", "Erie", "Genesee", "Greene", "Hamilton", "Lewis",
  "Livingston", "Montgomery", "Oneida", "Onondaga", "Ontario", "Orange", "Oswego", "Otsego", "Putnam",
  "Rensselaer", "Rockland", "Schuyler", "St Lawrence", "Steuben", "Suffolk", "Sullivan", "Tioga",
  "Tompkins", "Ulster", "Warren", "Wayne", "Westchester",
  "Bronx", "Kings", "New York", "Queens", "Richmond",
] as const;

const OUT_FIELDS = [
  "COUNTY_NAME", "MUNI_NAME", "SWIS", "PRINT_KEY", "SBL", "PARCEL_ADDR", "PROP_CLASS",
  "ACRES", "CALC_ACRES", "PRIMARY_OWNER", "AG_DIST_NAME",
].join(",");

/** Matches a county name to the canonical spelling in NYS_PUBLIC_COUNTIES, or null. */
export function nysCounty(name: string): string | null {
  const key = (s: string) => s.toLowerCase().replace(/\bcounty\b/, "").replace(/[^a-z]/g, "");
  return NYS_PUBLIC_COUNTIES.find((c) => key(c) === key(name)) ?? null;
}

/** Tax map IDs (print keys) look like 123.-4-5.1 or 45.00-1-12; keep only those characters. */
const cleanPrintKey = (s: string) => s.replace(/[^0-9a-z.\-/ ]/gi, "").replace(/\s+/g, " ").trim();
const cleanName = (s: string) => s.replace(/[^a-z .\-]/gi, "").trim().toUpperCase();

export class NysParcelsProvider implements ParcelProvider {
  readonly name = "nys-gis";

  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async findByApn(printKey: string, area: ParcelArea): Promise<ParcelResult[]> {
    const county = nysCounty(area.county);
    if (!county) throw new ParcelLookupError(`${area.county} County does not share parcel data with the state map yet.`, 404);
    const key = cleanPrintKey(printKey);
    if (!key) return [];

    const clauses = [`UPPER(COUNTY_NAME) = '${county.toUpperCase()}'`, `PRINT_KEY = '${key}'`];
    const muni = area.municipality ? cleanName(area.municipality) : "";
    if (muni) clauses.push(`UPPER(MUNI_NAME) LIKE '${muni}%'`);

    const params = new URLSearchParams({
      where: clauses.join(" AND "),
      outFields: OUT_FIELDS,
      returnGeometry: "true",
      outSR: "4326",
      geometryPrecision: "7",
      resultRecordCount: "25",
      f: "geojson",
    });
    let res: Response | null = null;
    for (const base of [NYS_PARCELS_URL, NYS_PARCELS_OLD_URL]) {
      res = await this.fetcher(`${base}/query?${params}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) }).catch(
        () => null,
      );
      if (res?.ok) break;
    }
    if (!res) throw new ParcelLookupError("The New York parcel map couldn't be reached. Try again in a minute.", 502);
    if (!res.ok) throw new ParcelLookupError(`The New York parcel map answered ${res.status}. Try again in a minute.`, 502);
    const body = (await res.json()) as {
      error?: { message?: string };
      features?: { geometry?: unknown; properties?: Record<string, unknown> }[];
    };
    if (body.error) throw new ParcelLookupError("The New York parcel map could not run the search.");

    const want = normalizeApn(key);
    return (body.features ?? [])
      .map((f): ParcelResult => {
        const p = f.properties ?? {};
        const muniName = toText(p.MUNI_NAME);
        const addr = toText(p.PARCEL_ADDR);
        const cls = toText(p.PROP_CLASS);
        return {
          apn: toText(p.PRINT_KEY) ?? key,
          ownerName: toText(p.PRIMARY_OWNER),
          deededAcres: toNumber(p.ACRES) ?? toNumber(p.CALC_ACRES),
          county: toText(p.COUNTY_NAME) ?? county,
          state: "NY",
          countyFips: null,
          municipality: muniName,
          swis: toText(p.SWIS),
          description: [addr, cls ? `property class ${cls}` : null, toText(p.AG_DIST_NAME)].filter(Boolean).join(" · ") || null,
          geometry: toGeometry(f.geometry),
          source: "nys-gis",
        };
      })
      .filter((p) => normalizeApn(p.apn) === want);
  }
}
