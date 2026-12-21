import { z } from "zod";
import { demoSoilPieces } from "@/db/soilsDemo";
import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { acresOf, polygonGeometry, type PolygonGeometry } from "@/lib/geo";
import { summarizeSoils } from "@/lib/soils/classify";
import { fetchSoilPieces, SoilLookupError } from "@/lib/soils/sda";

const body = z.object({ geometry: polygonGeometry });
const MAX_ACRES = 5000;
const MAX_POINTS = 2000;

const pointCount = (g: PolygonGeometry) =>
  (g.type === "Polygon" ? [g.coordinates] : g.coordinates).flat().reduce((n, ring) => n + ring.length, 0);

/**
 * POST /api/soils { geometry } — the soil survey's map units inside a field,
 * each rated for wetness, so the map can show likely wet spots.
 */
export async function POST(request: Request) {
  if (!(await sessionFarmId())) return unauthorized();
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Send the field's outline." }, { status: 400 });
  const { geometry } = parsed.data;
  const acres = acresOf(geometry);
  if (acres > MAX_ACRES || pointCount(geometry) > MAX_POINTS) {
    return Response.json({ error: `Soil lookups work on fields up to ${MAX_ACRES.toLocaleString()} acres.` }, { status: 400 });
  }
  const demo = process.env.SOIL_DEMO_DATA === "1";
  try {
    const pieces = demo ? await demoSoilPieces(geometry) : await fetchSoilPieces(geometry);
    return Response.json({ source: demo ? "Demo soils (not real)" : "USDA NRCS SSURGO", ...summarizeSoils(acres, pieces) });
  } catch (e) {
    if (e instanceof SoilLookupError) return Response.json({ error: e.message, detail: e.detail }, { status: 502 });
    throw e;
  }
}
