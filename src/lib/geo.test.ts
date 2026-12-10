import { describe, expect, it } from "vitest";
import { acresOf, polygonGeometry, type PolygonGeometry } from "./geo";

describe("acresOf", () => {
  it("measures a quarter-quarter section in Iowa as about 40 acres", () => {
    // 1/4 mile (402.336 m) square near Ames, Iowa.
    const lat = 42.0;
    const dLat = 402.336 / 111_132;
    const dLon = 402.336 / (111_320 * Math.cos((lat * Math.PI) / 180));
    const geom: PolygonGeometry = {
      type: "Polygon",
        coordinates: [[[-93.6, lat], [-93.6 + dLon, lat], [-93.6 + dLon, lat + dLat], [-93.6, lat + dLat], [-93.6, lat]]],
    };
    expect(acresOf(geom)).toBeGreaterThan(39.5);
    expect(acresOf(geom)).toBeLessThan(40.5);
  });
});

describe("polygonGeometry", () => {
  it("rejects a ring with too few points", () => {
    const r = polygonGeometry.safeParse({ type: "Polygon", coordinates: [[[0, 0], [1, 1], [0, 0]]] });
    expect(r.success).toBe(false);
  });
  it("rejects longitude out of range", () => {
    const r = polygonGeometry.safeParse({ type: "Polygon", coordinates: [[[200, 0], [1, 1], [1, 0], [200, 0]]] });
    expect(r.success).toBe(false);
  });
});
