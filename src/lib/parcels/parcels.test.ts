import { describe, expect, it, vi } from "vitest";
import { ArcGisCountyProvider } from "./arcgis";
import { DemoProvider } from "./demo";
import { NysParcelsProvider, nysCounty } from "./nys";
import { providerFor } from "./index";
import { countySlug, normalizeApn } from "./normalize";
import { RegridProvider } from "./regrid";

const square = { type: "Polygon", coordinates: [[[-93.6, 42], [-93.59, 42], [-93.59, 42.01], [-93.6, 42.01], [-93.6, 42]]] };
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("normalize", () => {
  it("compares tax map IDs on letters and digits only", () => {
    expect(normalizeApn("08-14-200-005")).toBe(normalizeApn("0814200005"));
    expect(normalizeApn(" 12.3a ")).toBe("123A");
  });
  it("turns county names into path slugs", () => {
    expect(countySlug("Story County")).toBe("story");
    expect(countySlug("St. Louis")).toBe("st-louis");
    expect(countySlug("Lac qui Parle")).toBe("lac-qui-parle");
  });
});

describe("RegridProvider", () => {
  it("queries by APN within the county and normalizes the result", async () => {
    const fetcher = vi.fn(async (_url: URL | RequestInfo) =>
      jsonResponse({
        parcels: {
          type: "FeatureCollection",
          features: [
            {
              type: "Feature",
              geometry: square,
              properties: {
                headline: "1234 County Rd",
                fields: { parcelnumb: "08-14-200-005", owner: "SAMPLE FARMS LLC", gisacre: 79.8, county: "Story", state2: "IA", geoid: "19169" },
              },
            },
            // A different parcel whose number only matches after stripping is kept; a different number is not.
            { type: "Feature", geometry: square, properties: { fields: { parcelnumb: "08-14-200-006" } } },
          ],
        },
      }),
    );
    const results = await new RegridProvider("tok", fetcher as unknown as typeof fetch).findByApn("0814200005", {
      state: "IA",
      county: "Story County",
    });
    const url = new URL(String(fetcher.mock.calls[0][0]));
    expect(url.pathname).toBe("/api/v2/parcels/apn");
    expect(url.searchParams.get("path")).toBe("/us/ia/story");
    expect(url.searchParams.get("parcelnumb")).toBe("0814200005");
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ apn: "08-14-200-005", ownerName: "SAMPLE FARMS LLC", deededAcres: 79.8, countyFips: "19169" });
    expect(results[0].geometry?.type).toBe("Polygon");
  });

  it("reports a rejected key clearly", async () => {
    const fetcher = vi.fn(async () => jsonResponse({}, 401));
    await expect(
      new RegridProvider("bad", fetcher as unknown as typeof fetch).findByApn("1", { state: "IA", county: "Story" }),
    ).rejects.toThrow(/API key/);
  });
});

describe("ArcGisCountyProvider", () => {
  const config = { state: "IA", county: "Story", layerUrl: "https://gis.example.gov/arcgis/rest/services/Parcels/MapServer/0", apnField: "PARCELID", ownerField: "OWNER", acresField: "ACRES" };

  it("asks the county layer for the parcel as GeoJSON in WGS84", async () => {
    const fetcher = vi.fn(async (_url: URL | RequestInfo) =>
      jsonResponse({ type: "FeatureCollection", features: [{ type: "Feature", geometry: square, properties: { PARCELID: "08-14-200-005", OWNER: "Sample", ACRES: "80.00" } }] }),
    );
    const results = await new ArcGisCountyProvider(config, fetcher as unknown as typeof fetch).findByApn("08-14-200-005", { state: "IA", county: "Story" });
    const url = new URL(String(fetcher.mock.calls[0][0]));
    expect(url.pathname).toBe("/arcgis/rest/services/Parcels/MapServer/0/query");
    expect(url.searchParams.get("where")).toBe("PARCELID = '08-14-200-005'");
    expect(url.searchParams.get("outSR")).toBe("4326");
    expect(results[0]).toMatchObject({ apn: "08-14-200-005", ownerName: "Sample", deededAcres: 80 });
  });

  it("strips quotes so input cannot change the where clause", async () => {
    const fetcher = vi.fn(async (_url: URL | RequestInfo) => jsonResponse({ features: [] }));
    await new ArcGisCountyProvider(config, fetcher as unknown as typeof fetch).findByApn("1' OR '1'='1", { state: "IA", county: "Story" });
    const where = new URL(String(fetcher.mock.calls[0][0])).searchParams.get("where");
    expect(where).toBe("PARCELID = '1 OR 11'");
  });
});

describe("NysParcelsProvider", () => {
  const feature = (printKey: string, muni: string) => ({
    type: "Feature",
    geometry: square,
    properties: { COUNTY_NAME: "Steuben", MUNI_NAME: muni, SWIS: "462089", PRINT_KEY: printKey, PARCEL_ADDR: "County Route 15", PROP_CLASS: "120", ACRES: 81.5, CALC_ACRES: 80.9, PRIMARY_OWNER: "SAMPLE FARMS LLC", AG_DIST_NAME: "Steuben County Ag District 1" },
  });

  it("falls back to the old state address when the new one fails", async () => {
    const fetcher = vi.fn(async (url: URL | RequestInfo) =>
      String(url).includes("nysgeohub")
        ? new Response("down", { status: 500 })
        : jsonResponse({ type: "FeatureCollection", features: [feature("59.00-1-26.300", "Hopewell")] }),
    );
    const r = await new NysParcelsProvider(fetcher as unknown as typeof fetch).findByApn("59.00-1-26.300", { state: "NY", county: "Ontario" });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(r[0]).toMatchObject({ apn: "59.00-1-26.300", municipality: "Hopewell" });
  });

  it("explains when both state addresses fail", async () => {
    const fetcher = vi.fn(async () => new Response("down", { status: 500 }));
    await expect(
      new NysParcelsProvider(fetcher as unknown as typeof fetch).findByApn("59.00-1-26.300", { state: "NY", county: "Ontario" }),
    ).rejects.toThrow("answered 500");
  });

  it("searches the statewide layer by county and tax map ID", async () => {
    const fetcher = vi.fn(async (_url: URL | RequestInfo) =>
      jsonResponse({ type: "FeatureCollection", features: [feature("123.00-1-5", "Bath"), feature("123.00-1-5", "Urbana")] }),
    );
    const r = await new NysParcelsProvider(fetcher as unknown as typeof fetch).findByApn(" 123.00-1-5 ", { state: "NY", county: "steuben county" });
    const url = new URL(String(fetcher.mock.calls[0][0]));
    expect(url.hostname).toBe("nysgeohub.ny.gov");
    expect(url.pathname).toBe("/arcgis/rest/services/Parcels/NYS_Tax_Parcels_Public/FeatureServer/1/query");
    expect(url.searchParams.get("where")).toBe("UPPER(COUNTY_NAME) = 'STEUBEN' AND PRINT_KEY = '123.00-1-5'");
    expect(url.searchParams.get("f")).toBe("geojson");
    expect(r).toHaveLength(2);
    expect(r[0]).toMatchObject({ apn: "123.00-1-5", ownerName: "SAMPLE FARMS LLC", deededAcres: 81.5, municipality: "Bath", swis: "462089", state: "NY" });
    expect(r[0].description).toContain("property class 120");
  });

  it("narrows by town and keeps quotes out of the query", async () => {
    const fetcher = vi.fn(async (_url: URL | RequestInfo) => jsonResponse({ features: [] }));
    await new NysParcelsProvider(fetcher as unknown as typeof fetch).findByApn("1'--", { state: "NY", county: "Steuben", municipality: "Bath'" });
    expect(new URL(String(fetcher.mock.calls[0][0])).searchParams.get("where")).toBe(
      "UPPER(COUNTY_NAME) = 'STEUBEN' AND PRINT_KEY = '1--' AND UPPER(MUNI_NAME) LIKE 'BATH%'",
    );
  });

  it("says when a county is not in the statewide layer", async () => {
    await expect(new NysParcelsProvider(vi.fn() as unknown as typeof fetch).findByApn("1", { state: "NY", county: "Dutchess" })).rejects.toThrow(
      /does not share/,
    );
  });

  it("matches county names loosely", () => {
    expect(nysCounty("St. Lawrence County")).toBe("St Lawrence");
    expect(nysCounty("Kings")).toBe("Kings");
    expect(nysCounty("Nassau")).toBeNull();
  });
});

describe("providerFor", () => {
  const area = { state: "IA", county: "Story" };
  it("uses the New York statewide layer for covered NY counties", () => {
    expect(providerFor({ state: "NY", county: "Steuben" }, {})?.name).toBe("nys-gis");
    expect(providerFor({ state: "NY", county: "Dutchess" }, {})).toBeNull();
  });
  it("uses Regrid elsewhere when a token is set", () => {
    expect(providerFor(area, { REGRID_API_TOKEN: "x" })?.name).toBe("regrid");
    expect(providerFor(area, {})).toBeNull();
  });
  it("uses sample data when asked", () => {
    expect(providerFor({ state: "NY", county: "Steuben" }, { PARCEL_DEMO_DATA: "1" })?.name).toBe("demo");
  });
});

describe("DemoProvider", () => {
  it("finds a sample parcel by tax map ID", async () => {
    const r = await new DemoProvider().findByApn("123.00-1-5", { state: "NY", county: "Steuben" });
    expect(r[0]?.deededAcres).toBe(80);
  });
});
