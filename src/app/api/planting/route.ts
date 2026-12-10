import { plantingFields } from "@/db/planting";
import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { weatherFor, WeatherError, type FieldWeather } from "@/lib/planting/weather";

/**
 * GET /api/planting — each field with its daily soil temperature and weather
 * (a few observed days plus the forecast) and the crop planned for the coming
 * season. The page applies the planting rules, so switching crops is instant.
 */
export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();

  // From August on, "the coming season" is next spring (winter wheat aside).
  const now = new Date();
  const year = now.getMonth() >= 7 ? now.getFullYear() + 1 : now.getFullYear();
  const list = await plantingFields(farmId, year);

  const results = await Promise.all(
    list.map(async (f) => {
      try {
        return { ...f, weather: await weatherFor(f.lat, f.lon), weatherError: null };
      } catch (e) {
        if (!(e instanceof WeatherError)) console.error("weather failed", e);
        const msg = e instanceof WeatherError ? e.message : "The weather service couldn't be reached.";
        return { ...f, weather: null as FieldWeather | null, weatherError: msg };
      }
    }),
  );
  return Response.json({ season: year, fields: results.map(({ lat: _lat, lon: _lon, ...f }) => f) });
}
