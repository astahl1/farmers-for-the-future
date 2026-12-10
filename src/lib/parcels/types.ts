import type { PolygonGeometry } from "@/lib/geo";

/** Where to look: two-letter state code and county name, e.g. IA / Story. */
export interface ParcelArea {
  state: string;
  county: string;
  /** Town or city, to narrow tax map IDs that repeat within a county (NY). */
  municipality?: string;
}

/** One tax parcel as returned by a lookup, normalized across providers. */
export interface ParcelResult {
  apn: string;
  ownerName: string | null;
  /** Acres from the county record, when it has one. */
  deededAcres: number | null;
  county: string | null;
  state: string | null;
  countyFips: string | null;
  /** Town, city or village the parcel is in. */
  municipality: string | null;
  /** New York's 6-digit municipality code; with the tax map ID it identifies a parcel statewide. */
  swis: string | null;
  /** Site address or legal description, for telling parcels apart. */
  description: string | null;
  geometry: PolygonGeometry | null;
  source: string;
}

export interface ParcelProvider {
  readonly name: string;
  findByApn(apn: string, area: ParcelArea): Promise<ParcelResult[]>;
}

export class ParcelLookupError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
  }
}
