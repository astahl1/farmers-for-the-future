import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { ForecastError, forecastFor } from "@/lib/weather/forecast";
import { forecastPlace } from "@/lib/weather/place";

/**
 * GET /api/forecast — two weeks of daily weather for the farm, today first, and
 * the `place` it is for. `forecast` is null until the farm has a ZIP code or a field.
 */
export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { point, place } = await forecastPlace(farmId);
  if (!point) return Response.json({ forecast: null, place });
  try {
    return Response.json({ forecast: await forecastFor(point.lat, point.lon), place });
  } catch (e) {
    if (e instanceof ForecastError) return Response.json({ error: e.message }, { status: 502 });
    throw e;
  }
}
