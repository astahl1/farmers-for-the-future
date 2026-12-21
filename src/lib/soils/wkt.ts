import type { PolygonGeometry } from "@/lib/geo";

type Ring = [number, number, ...number[]][];

/** WKT for a GeoJSON polygon or multipolygon, with 7 decimal places (about 1 cm). */
export function toWkt(g: PolygonGeometry): string {
  const ring = (r: Ring) => `(${r.map(([x, y]) => `${x.toFixed(7)} ${y.toFixed(7)}`).join(", ")})`;
  const poly = (p: Ring[]) => `(${p.map(ring).join(", ")})`;
  return g.type === "Polygon" ? `POLYGON ${poly(g.coordinates)}` : `MULTIPOLYGON (${g.coordinates.map(poly).join(", ")})`;
}

/**
 * Read the polygon parts of a WKT geometry (POLYGON, MULTIPOLYGON or a
 * GEOMETRYCOLLECTION holding them). Lines and points left over from clipping
 * are dropped. Returns null when there is no area.
 */
export function polygonsFromWkt(wkt: string): PolygonGeometry | null {
  const polys: Ring[][] = [];
  const re = /(MULTIPOLYGON|POLYGON)\s*(?:Z|M|ZM)?\s*\(/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(wkt))) {
    const start = m.index + m[0].length - 1;
    const end = matchParen(wkt, start);
    if (end < 0) break;
    const body = parseNested(wkt.slice(start, end + 1));
    if (m[1].toUpperCase() === "POLYGON") polys.push(body as Ring[]);
    else polys.push(...(body as Ring[][]));
    re.lastIndex = end + 1;
  }
  const valid = polys.filter((p) => p.length > 0 && p[0].length >= 4);
  if (valid.length === 0) return null;
  return valid.length === 1 ? { type: "Polygon", coordinates: valid[0] } : { type: "MultiPolygon", coordinates: valid };
}

function matchParen(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/** "((1 2, 3 4), (5 6))" → nested arrays; innermost lists become [x, y] pairs. */
function parseNested(s: string): unknown {
  const inner = s.trim().slice(1, -1).trim();
  if (!inner.startsWith("(")) {
    return inner.split(",").map((pt) => pt.trim().split(/\s+/).slice(0, 2).map(Number) as [number, number]);
  }
  const parts: string[] = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < inner.length; i++) {
    if (inner[i] === "(") {
      if (depth++ === 0) from = i;
    } else if (inner[i] === ")" && --depth === 0) parts.push(inner.slice(from, i + 1));
  }
  return parts.map(parseNested);
}
