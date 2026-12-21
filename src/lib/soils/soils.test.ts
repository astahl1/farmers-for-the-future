import { describe, expect, it } from "vitest";
import { acresOf, type PolygonGeometry } from "@/lib/geo";
import { summarizeSoils, wetnessOf } from "./classify";
import { piecesFromSda, soilQuery, soilQueryPlain } from "./sda";
import { polygonsFromWkt, toWkt } from "./wkt";

const square: PolygonGeometry = {
  type: "Polygon",
  coordinates: [[[-77.2, 42.8], [-77.19, 42.8], [-77.19, 42.81], [-77.2, 42.81], [-77.2, 42.8]]],
};

describe("wkt", () => {
  it("round-trips a polygon", () => {
    const wkt = toWkt(square);
    expect(wkt.startsWith("POLYGON ((-77.2000000 42.8000000,")).toBe(true);
    expect(polygonsFromWkt(wkt)).toEqual(square);
  });

  it("reads multipolygons and keeps only polygons from a collection", () => {
    const m = polygonsFromWkt("MULTIPOLYGON (((0 0, 1 0, 1 1, 0 0)), ((2 2, 3 2, 3 3, 2 2), (2.1 2.1, 2.2 2.1, 2.2 2.2, 2.1 2.1)))");
    expect(m?.type).toBe("MultiPolygon");
    expect((m as { coordinates: unknown[] }).coordinates).toHaveLength(2);
    const gc = polygonsFromWkt("GEOMETRYCOLLECTION (LINESTRING (0 0, 1 1), POLYGON ((0 0, 1 0, 1 1, 0 0)))");
    expect(gc).toEqual({ type: "Polygon", coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] });
    expect(polygonsFromWkt("GEOMETRYCOLLECTION EMPTY")).toBeNull();
    expect(polygonsFromWkt("LINESTRING (0 0, 1 1)")).toBeNull();
  });
});

describe("soil query", () => {
  it("embeds the field as WKT and asks for the wetness ratings", () => {
    const q = soilQuery(square);
    expect(q).toContain("~DeclareGeometry(@aoi)~");
    expect(q).toContain("geometry::STGeomFromText('POLYGON ((-77.2000000 42.8000000");
    expect(q).toContain("~GetClippedMapunits(@aoi,polygon,geo,@clipped)~");
    expect(q).toContain("drclassdcd");
    expect(soilQueryPlain(square)).toContain("STIntersection(@aoi)");
  });
});

describe("wetness", () => {
  it("rates by drainage class, hydric share, flooding and ponding", () => {
    const base = { drainage: "Well drained", hydricPct: 0, flooding: "None", pondingPct: 0 };
    expect(wetnessOf(base)).toBe(0);
    expect(wetnessOf({ ...base, drainage: "Somewhat poorly drained" })).toBe(1);
    expect(wetnessOf({ ...base, drainage: "Poorly drained" })).toBe(2);
    expect(wetnessOf({ ...base, drainage: "Very poorly drained" })).toBe(3);
    expect(wetnessOf({ ...base, hydricPct: 85 })).toBe(2);
    expect(wetnessOf({ ...base, flooding: "Occasional" })).toBe(2);
    expect(wetnessOf({ ...base, pondingPct: 60 })).toBe(2);
    expect(wetnessOf({ drainage: null, hydricPct: null, flooding: null, pondingPct: null })).toBe(0);
  });
});

describe("SDA response", () => {
  const response = {
    Table: [
      ["mukey", "muname", "drclassdcd", "hydclprs", "flodfreqdcd", "pondfreqprs", "wkt"],
      ["111", "Honeoye silt loam", "Well drained", "0", "None", "0", "POLYGON ((-77.2 42.8, -77.19 42.8, -77.19 42.805, -77.2 42.805, -77.2 42.8))"],
      ["222", "Lyons silt loam", "Poorly drained", "90", "None", "50", "POLYGON ((-77.2 42.805, -77.19 42.805, -77.19 42.81, -77.2 42.81, -77.2 42.805))"],
      ["333", "Sliver", "Well drained", "0", "None", "0", "LINESTRING (-77.2 42.8, -77.19 42.8)"],
    ],
  };

  it("parses rows and drops pieces with no area", () => {
    const pieces = piecesFromSda(response);
    expect(pieces).toHaveLength(2);
    expect(pieces[1]).toMatchObject({ mukey: "222", name: "Lyons silt loam", drainage: "Poorly drained", hydricPct: 90, pondingPct: 50 });
    expect(piecesFromSda({})).toEqual([]);
  });

  it("summarizes wet acres, wettest first", () => {
    const s = summarizeSoils(acresOf(square), piecesFromSda(response));
    expect(s.units.map((u) => u.name)).toEqual(["Lyons silt loam", "Honeoye silt loam"]);
    expect(s.units[0].wetness).toBe(2);
    expect(s.wetAcres).toBeCloseTo(acresOf(square) / 2, 0);
    expect(s.units[0].pct).toBe(50);
    expect(s.dampAcres).toBe(0);
  });
});
