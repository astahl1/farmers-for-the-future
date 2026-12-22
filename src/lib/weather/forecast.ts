/**
 * One forecast for the whole farm: two weeks of daily weather for planning
 * planting and jobs. The Planting page's per-field soil checks use
 * src/lib/planting/weather.ts instead.
 */

export interface ForecastDay {
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** WMO weather code; describe it with `conditionFor`. */
  code: number | null;
  highF: number | null;
  lowF: number | null;
  /** Rain and melted snow, inches. */
  rainIn: number | null;
  /** Highest hourly chance of rain that day, percent. */
  rainChance: number | null;
  /** Strongest sustained wind and gust, mph. */
  windMph: number | null;
  gustMph: number | null;
  /** Average soil temperature at about 2 inches, °F. */
  soilF: number | null;
}

export interface Forecast {
  source: string;
  /** True when the numbers are made up (WEATHER_DEMO_DATA=1). */
  demo: boolean;
  /** Today first. */
  days: ForecastDay[];
}

export class ForecastError extends Error {}

export const FORECAST_DAYS = 14;
const TIMEZONE = "America/New_York";

export type ConditionIcon = "sun" | "partly" | "cloud" | "fog" | "rain" | "snow" | "storm";

/** WMO weather codes, as Open-Meteo reports them, in plain words. */
export function conditionFor(code: number | null): { label: string; icon: ConditionIcon } | null {
  if (code == null) return null;
  if (code === 0) return { label: "Clear", icon: "sun" };
  if (code <= 2) return { label: "Partly cloudy", icon: "partly" };
  if (code === 3) return { label: "Cloudy", icon: "cloud" };
  if (code === 45 || code === 48) return { label: "Fog", icon: "fog" };
  if (code >= 51 && code <= 55) return { label: "Drizzle", icon: "rain" };
  if (code === 56 || code === 57 || code === 66 || code === 67) return { label: "Freezing rain", icon: "rain" };
  if (code >= 61 && code <= 65) return { label: "Rain", icon: "rain" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: "Snow", icon: "snow" };
  if (code >= 80 && code <= 82) return { label: "Showers", icon: "rain" };
  if (code >= 95) return { label: "Thunderstorms", icon: "storm" };
  return null;
}

type Series = (number | null)[] | undefined;
interface OpenMeteoForecast {
  hourly?: { time: string[]; soil_temperature_6cm?: Series };
  daily?: {
    time: string[];
    weather_code?: Series;
    temperature_2m_max?: Series;
    temperature_2m_min?: Series;
    precipitation_sum?: Series;
    precipitation_probability_max?: Series;
    wind_speed_10m_max?: Series;
    wind_gusts_10m_max?: Series;
  };
}

const whole = (n: number | null | undefined) => (n == null ? null : Math.round(n));

/** Turn an Open-Meteo response (°F, inches, mph, local time) into one entry per day. */
export function forecastFromOpenMeteo(json: OpenMeteoForecast): ForecastDay[] {
  const d = json.daily;
  if (!d?.time?.length) throw new ForecastError("The forecast came back empty.");
  const soil = new Map<string, { sum: number; n: number }>();
  json.hourly?.time.forEach((t, i) => {
    const v = json.hourly?.soil_temperature_6cm?.[i];
    if (v == null) return;
    const s = soil.get(t.slice(0, 10)) ?? { sum: 0, n: 0 };
    soil.set(t.slice(0, 10), { sum: s.sum + v, n: s.n + 1 });
  });
  return d.time.map((date, i) => {
    const s = soil.get(date);
    const rain = d.precipitation_sum?.[i];
    return {
      date,
      code: d.weather_code?.[i] ?? null,
      highF: whole(d.temperature_2m_max?.[i]),
      lowF: whole(d.temperature_2m_min?.[i]),
      rainIn: rain == null ? null : Math.round(rain * 100) / 100,
      rainChance: whole(d.precipitation_probability_max?.[i]),
      windMph: whole(d.wind_speed_10m_max?.[i]),
      gustMph: whole(d.wind_gusts_10m_max?.[i]),
      soilF: s ? whole(s.sum / s.n) : null,
    };
  });
}

/** The free endpoint is for non-commercial use; set OPEN_METEO_API_KEY before charging customers. */
async function fetchForecast(lat: number, lon: number): Promise<Forecast> {
  const key = process.env.OPEN_METEO_API_KEY;
  const url = new URL(key ? "https://customer-api.open-meteo.com/v1/forecast" : "https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: "soil_temperature_6cm",
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max",
    temperature_unit: "fahrenheit",
    precipitation_unit: "inch",
    wind_speed_unit: "mph",
    timezone: TIMEZONE,
    forecast_days: String(FORECAST_DAYS),
    ...(key ? { apikey: key } : {}),
  }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) throw new ForecastError("The weather service couldn't be reached. Try again in a few minutes.");
  return { source: "Open-Meteo", demo: false, days: forecastFromOpenMeteo(await res.json()) };
}

/** Today's date in New York, YYYY-MM-DD. */
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE }).format(new Date());

/** Made-up weather starting on `start`, for trying the app without the weather service. */
export function demoForecast(start: string): Forecast {
  const codes = [0, 1, 3, 61, 80, 2, 0, 1, 3, 95, 63, 2, 0, 1];
  const t0 = Date.parse(`${start}T12:00:00Z`);
  const days = codes.slice(0, FORECAST_DAYS).map((code, i) => {
    const wet = code >= 51;
    const highF = 60 + ((i * 5) % 13) - (wet ? 6 : 0);
    return {
      date: new Date(t0 + i * 86_400_000).toISOString().slice(0, 10),
      code,
      highF,
      lowF: highF - 19,
      rainIn: wet ? 0.35 + (i % 3) * 0.2 : 0,
      rainChance: wet ? 80 : (i % 3) * 10,
      windMph: 6 + ((i * 3) % 11),
      gustMph: 13 + ((i * 5) % 17),
      soilF: 48 + Math.round(i * 0.7),
    };
  });
  return { source: "Sample weather", demo: true, days };
}

const cache = new Map<string, { at: number; value: Promise<Forecast> }>();
const TTL_MS = 60 * 60 * 1000;

/** The forecast for a point, kept for an hour. Points within about half a mile share one request, so the ZIP code shown with it holds. */
export function forecastFor(lat: number, lon: number): Promise<Forecast> {
  const date = today();
  if (process.env.WEATHER_DEMO_DATA === "1") return Promise.resolve(demoForecast(date));
  const qLat = Math.round(lat * 100) / 100;
  const qLon = Math.round(lon * 100) / 100;
  for (const [k, v] of cache) if (Date.now() - v.at >= TTL_MS) cache.delete(k);
  // The date is part of the key so a new day never starts with yesterday's forecast.
  const key = `${date},${qLat},${qLon}`;
  const hit = cache.get(key);
  if (hit) return hit.value;
  const value = fetchForecast(qLat, qLon);
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  return value;
}
