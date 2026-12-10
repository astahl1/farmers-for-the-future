import { normalizeApn, toGeometry, toNumber, toText } from "./normalize";
import { ParcelLookupError, type ParcelArea, type ParcelProvider, type ParcelResult } from "./types";

/**
 * A county's own public parcel layer on an ArcGIS server (free, most US
 * counties publish one). Each county names its fields differently, so each
 * gets a small config in counties.ts.
 */
export interface ArcGisCountyConfig {
  state: string;
  county: string;
  countyFips?: string;
  /** Layer URL ending in /FeatureServer/<n> or /MapServer/<n>. */
  layerUrl: string;
  apnField: string;
  ownerField?: string;
  acresField?: string;
  descriptionField?: string;
}

export class ArcGisCountyProvider implements ParcelProvider {
  readonly name = "county-gis";

  constructor(
    private readonly config: ArcGisCountyConfig,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async findByApn(apn: string, _area: ParcelArea): Promise<ParcelResult[]> {
    const c = this.config;
    // Only letters, digits, dashes, dots and spaces reach the where clause.
    const safe = apn.replace(/[^0-9a-z.\- ]/gi, "").trim();
    if (!safe) return [];
    const url = new URL(`${c.layerUrl.replace(/\/$/, "")}/query`);
    url.searchParams.set("where", `${c.apnField} = '${safe}'`);
    url.searchParams.set("outFields", "*");
    url.searchParams.set("outSR", "4326");
    url.searchParams.set("returnGeometry", "true");
    url.searchParams.set("f", "geojson");

    const res = await this.fetcher(url, { cache: "no-store" });
    if (!res.ok) throw new ParcelLookupError(`The county parcel map answered ${res.status}.`);
    const body = (await res.json()) as {
      error?: { message?: string };
      features?: { geometry?: unknown; properties?: Record<string, unknown> }[];
    };
    if (body.error) throw new ParcelLookupError(`The county parcel map refused the search: ${body.error.message}`);

    const want = normalizeApn(apn);
    return (body.features ?? [])
      .map((f) => {
        const p = f.properties ?? {};
        return {
          apn: toText(p[c.apnField]) ?? safe,
          ownerName: c.ownerField ? toText(p[c.ownerField]) : null,
          deededAcres: c.acresField ? toNumber(p[c.acresField]) : null,
          county: c.county,
          state: c.state,
          countyFips: c.countyFips ?? null,
          municipality: null,
          swis: null,
          description: c.descriptionField ? toText(p[c.descriptionField]) : null,
          geometry: toGeometry(f.geometry),
          source: "county-gis",
        };
      })
      .filter((p) => normalizeApn(p.apn) === want);
  }
}
