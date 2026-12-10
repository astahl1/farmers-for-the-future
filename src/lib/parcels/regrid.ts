import { countySlug, normalizeApn, toGeometry, toNumber, toText } from "./normalize";
import { ParcelLookupError, type ParcelArea, type ParcelProvider, type ParcelResult } from "./types";

const BASE = "https://app.regrid.com/api/v2/parcels/apn";

interface RegridFeature {
  geometry?: unknown;
  properties?: { headline?: string; fields?: Record<string, unknown> };
}

/**
 * Nationwide parcels from Regrid's Parcel API (paid; a trial token covers a
 * few sample counties). Docs: https://support.regrid.com/reference/get_parcels-apn-1
 */
export class RegridProvider implements ParcelProvider {
  readonly name = "regrid";

  constructor(
    private readonly token: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async findByApn(apn: string, area: ParcelArea): Promise<ParcelResult[]> {
    const url = new URL(BASE);
    url.searchParams.set("parcelnumb", apn);
    url.searchParams.set("path", `/us/${area.state.toLowerCase()}/${countySlug(area.county)}`);
    url.searchParams.set("limit", "10");
    url.searchParams.set("return_matched_buildings", "false");
    url.searchParams.set("return_zoning", "false");
    url.searchParams.set("token", this.token);

    const res = await this.fetcher(url, { headers: { Accept: "application/json" }, cache: "no-store" });
    if (res.status === 401 || res.status === 403)
      throw new ParcelLookupError("The parcel data service rejected our API key.", 502);
    if (!res.ok) throw new ParcelLookupError(`The parcel data service answered ${res.status}.`);

    const body = (await res.json()) as { parcels?: { features?: RegridFeature[] } };
    const want = normalizeApn(apn);
    return (body.parcels?.features ?? [])
      .map((f) => toResult(f))
      .filter((p) => normalizeApn(p.apn) === want || want.length === 0);
  }
}

function toResult(f: RegridFeature): ParcelResult {
  const p = f.properties?.fields ?? {};
  return {
    apn: toText(p.parcelnumb) ?? toText(p.parcelnumb_no_formatting) ?? "",
    ownerName: toText(p.owner),
    deededAcres: toNumber(p.gisacre) ?? toNumber(p.ll_gisacre),
    county: toText(p.county),
    state: toText(p.state2),
    countyFips: toText(p.geoid),
    municipality: toText(p.city),
    swis: null,
    description: toText(p.address) ?? toText(p.legaldesc) ?? toText(f.properties?.headline),
    geometry: toGeometry(f.geometry),
    source: "regrid",
  };
}
