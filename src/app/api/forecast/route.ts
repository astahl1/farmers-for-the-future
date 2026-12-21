import { farmCenter } from "@/db/fields";
import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { ForecastError, forecastFor } from "@/lib/weather/forecast";

/**
 * GET /api/forecast — two weeks of daily weather for the farm, today first.
 * `forecast` is null until the farm has a field, since that's what places it.
 */
export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const center = await farmCenter(farmId);
  if (!center) return Response.json({ forecast: null });
  try {
    return Response.json({ forecast: await forecastFor(center.lat, center.lon) });
  } catch (e) {
    if (e instanceof ForecastError) return Response.json({ error: e.message }, { status: 502 });
    throw e;
  }
}
