import type { PolygonGeometry } from "@/lib/geo";
import { normalizeApn } from "./normalize";
import type { ParcelArea, ParcelProvider, ParcelResult } from "./types";

/** Square parcel of about `acres` acres with its southwest corner at lon/lat. */
function square(lon: number, lat: number, acres: number): PolygonGeometry {
  const side = Math.sqrt(acres * 4046.8564224);
  const dLat = side / 111_132;
  const dLon = side / (111_320 * Math.cos((lat * Math.PI) / 180));
  return {
    type: "Polygon",
    coordinates: [[[lon, lat], [lon + dLon, lat], [lon + dLon, lat + dLat], [lon, lat + dLat], [lon, lat]]],
  };
}

// Made-up parcels in farm country near Bath, Steuben County, NY.
const SAMPLES: ParcelResult[] = [
  { apn: "123.00-1-5", acres: 80, lon: -77.33, lat: 42.35, muni: "Bath" },
  { apn: "123.00-1-7", acres: 60, lon: -77.318, lat: 42.35, muni: "Bath" },
  { apn: "124.00-2-11", acres: 40, lon: -77.33, lat: 42.341, muni: "Bath" },
].map((s) => ({
  apn: s.apn,
  ownerName: "Sample Farms LLC",
  deededAcres: s.acres,
  county: "Steuben",
  state: "NY",
  countyFips: null,
  municipality: s.muni,
  swis: "462089",
  description: "Sample parcel for local development · property class 112",
  geometry: square(s.lon, s.lat, s.acres),
  source: "demo",
}));

/** Used when no parcel data source is reachable or configured, so the flow can be tried locally. */
export class DemoProvider implements ParcelProvider {
  readonly name = "demo";
  async findByApn(apn: string, _area: ParcelArea): Promise<ParcelResult[]> {
    return SAMPLES.filter((p) => normalizeApn(p.apn) === normalizeApn(apn));
  }
}
