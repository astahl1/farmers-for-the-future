import { ArcGisCountyProvider } from "./arcgis";
import { COUNTY_LAYERS } from "./counties";
import { DemoProvider } from "./demo";
import { countySlug } from "./normalize";
import { NysParcelsProvider, nysCounty } from "./nys";
import { RegridProvider } from "./regrid";
import type { ParcelArea, ParcelProvider } from "./types";

export * from "./types";
export { NYS_PUBLIC_COUNTIES } from "./nys";

/**
 * Pick the data source for an area. Sample data wins when PARCEL_DEMO_DATA=1
 * (local development); then a county's own layer from counties.ts; then New
 * York's free statewide layer; then Regrid when a token is set. Returns null
 * when nothing can serve the area.
 */
export function providerFor(area: ParcelArea, env: Record<string, string | undefined> = process.env): ParcelProvider | null {
  if (env.PARCEL_DEMO_DATA === "1") return new DemoProvider();
  const county = COUNTY_LAYERS.find(
    (c) => c.state.toUpperCase() === area.state.toUpperCase() && countySlug(c.county) === countySlug(area.county),
  );
  if (county) return new ArcGisCountyProvider(county);
  if (area.state.toUpperCase() === "NY" && nysCounty(area.county)) return new NysParcelsProvider();
  if (env.REGRID_API_TOKEN) return new RegridProvider(env.REGRID_API_TOKEN);
  return null;
}
