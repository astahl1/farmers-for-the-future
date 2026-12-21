import type { DailyWeather } from "./rules";

export interface FieldWeather {
  source: string;
  /** True when the numbers are made up (WEATHER_DEMO_DATA=1). */
  demo?: boolean;
  /** Index of today in `days`; earlier days are observed, later ones forecast. */
  today: number;
  days: DailyWeather[];
}

export class WeatherError extends Error {}

/** Days of observed weather before today. Two are needed for the wet-soil check. */
export const PAST_DAYS = 3;
export const FORECAST_DAYS = 8;
const TIMEZONE = "America/New_York";

interface OpenMeteoResponse {
  hourly?: { time: string[]; soil_temperature_6cm?: (number | null)[] };
  daily?: {
    time: string[];
    temperature_2m_min?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    precipitation_sum?: (number | null)[];
    precipitation_probability_max?: (number | null)[];
  };
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n: number | null | undefined) => (n == null ? null : Math.round(n * 10) / 10);

/** Turn an Open-Meteo response (°F, inches, local time) into one row per day. */
export function dailyFromOpenMeteo(json: OpenMeteoResponse): DailyWeather[] {
  const d = json.daily;
  if (!d?.time?.length) throw new WeatherError("The forecast came back empty.");
  const soilByDay = new Map<string, number[]>();
  const h = json.hourly;
  h?.time.forEach((t, i) => {
    const v = h.soil_temperature_6cm?.[i];
    if (v == null) return;
    const day = t.slice(0, 10);
    soilByDay.set(day, [...(soilByDay.get(day) ?? []), v]);
  });
  return d.time.map((date, i) => ({
    date,
    soilF: r1(avg(soilByDay.get(date) ?? [])),
    airMinF: r1(d.temperature_2m_min?.[i]),
    airMaxF: r1(d.temperature_2m_max?.[i]),
    rainIn: d.precipitation_sum?.[i] == null ? null : Math.round(d.precipitation_sum[i]! * 100) / 100,
    rainChance: d.precipitation_probability_max?.[i] ?? null,
  }));
}

/**
 * Open-Meteo forecast. The free endpoint is for non-commercial use; set
 * OPEN_METEO_API_KEY (a paid plan) before charging customers.
 */
async function fetchOpenMeteo(lat: number, lon: number): Promise<FieldWeather> {
  const key = process.env.OPEN_METEO_API_KEY;
  const url = new URL(key ? "https://customer-api.open-meteo.com/v1/forecast" : "https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lon.toFixed(3),
    hourly: "soil_temperature_6cm",
    daily: "temperature_2m_min,temperature_2m_max,precipitation_sum,precipitation_probability_max",
    temperature_unit: "fahrenheit",
    precipitation_unit: "inch",
    timezone: TIMEZONE,
    past_days: String(PAST_DAYS),
    forecast_days: String(FORECAST_DAYS),
    ...(key ? { apikey: key } : {}),
  }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!res?.ok) throw new WeatherError("The weather service couldn't be reached. Try again in a few minutes.");
  return { source: "Open-Meteo", today: PAST_DAYS, days: dailyFromOpenMeteo(await res.json()) };
}

/**
 * Made-up early-May weather for trying the page without network access
 * (PARCEL_DEMO_DATA-style switch: WEATHER_DEMO_DATA=1). Fields a little
 * farther south run a little warmer.
 */
export function demoWeather(lat: number, lon: number): FieldWeather {
  const start = Date.UTC(2027, 4, 4 - PAST_DAYS);
  const offset = ((Math.abs(Math.round(lat * 100) + Math.round(lon * 100)) % 7) - 3) * 0.9;
  const days: DailyWeather[] = [];
  for (let i = 0; i < PAST_DAYS + FORECAST_DAYS; i++) {
    const date = new Date(start + i * 86_400_000).toISOString().slice(0, 10);
    const soil = 45.5 + i * 1.1 + offset - (i === PAST_DAYS + 5 ? 3 : 0);
    days.push({
      date,
      soilF: r1(soil),
      airMinF: r1(soil - 9),
      airMaxF: r1(soil + 16),
      rainIn: i === PAST_DAYS + 5 ? 0.6 : i === 1 ? 0.2 : 0,
      rainChance: i === PAST_DAYS + 5 ? 80 : 10,
    });
  }
  return { source: "Demo weather (not real)", demo: true, today: PAST_DAYS, days };
}

const cache = new Map<string, { at: number; value: Promise<FieldWeather> }>();
const TTL_MS = 60 * 60 * 1000;

/**
 * Weather for a point. Nearby fields (within about 3 miles) share one request,
 * and results are kept for an hour.
 */
export function weatherFor(lat: number, lon: number): Promise<FieldWeather> {
  const qLat = Math.round(lat * 20) / 20;
  const qLon = Math.round(lon * 20) / 20;
  if (process.env.WEATHER_DEMO_DATA === "1") return Promise.resolve(demoWeather(qLat, qLon));
  const key = `${qLat},${qLon}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = fetchOpenMeteo(qLat, qLon);
  cache.set(key, { at: Date.now(), value });
  value.catch(() => cache.delete(key));
  return value;
}
