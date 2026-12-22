"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CROP_RULES, recommend, ruleFor, type PlantingStatus, type Recommendation } from "@/lib/planting/rules";
import type { FieldWeather } from "@/lib/planting/weather";
import { card, send } from "./records/format";
import ForecastPanel from "./weather/ForecastPanel";

interface FieldRow {
  id: string;
  name: string;
  acres: number;
  plannedCrop: string | null;
  resting: boolean;
  weather: FieldWeather | null;
  weatherError: string | null;
}

export interface PlantingData {
  season: number;
  fields: FieldRow[];
}

export const STATUS: Record<PlantingStatus, { label: string; badge: string }> = {
  plant: { label: "Plant now", badge: "bg-green-800 text-white" },
  soon: { label: "Getting close", badge: "bg-amber-400 text-amber-950" },
  wait: { label: "Wait", badge: "bg-red-100 text-red-900" },
  season: { label: "Off season", badge: "bg-stone-200 text-stone-700" },
};
export const ORDER: PlantingStatus[] = ["plant", "soon", "wait", "season"];
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekday = (d: string) => WEEKDAY[new Date(`${d}T12:00:00Z`).getUTCDay()];
const DEFAULT_CROP = "Corn";
/** The crop to give advice for: the planned one if there are rules for it. */
export const plantable = (crop: string | null) => (crop && ruleFor(crop) ? crop : DEFAULT_CROP);

/**
 * The "When to plant" part of Crop Management: soil temperature advice per field
 * and the farm forecast. Change `version` to load it again after a plan changes.
 */
export default function PlantingAlerts({ version }: { version: number }) {
  const [data, setData] = useState<PlantingData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [crops, setCrops] = useState<Record<string, string>>({});

  useEffect(() => {
    let stale = false;
    send<PlantingData>("/api/planting", "GET").then(
      (d) => {
        if (stale) return;
        setData(d);
        setError(null);
      },
      (e: Error) => !stale && setError(e.message),
    );
    return () => {
      stale = true;
    };
  }, [version]);

  // Links to #when-to-plant arrive before this section has loaded, so go there once it has.
  const section = useRef<HTMLElement>(null);
  const loaded = data != null;
  useEffect(() => {
    if (loaded && window.location.hash === "#when-to-plant") section.current?.scrollIntoView({ block: "start" });
  }, [loaded]);

  const rows = useMemo(
    () =>
      (data?.fields ?? []).filter((f) => !f.resting).map((f) => {
        const crop = crops[f.id] ?? plantable(f.plannedCrop);
        const rec: Recommendation | null = f.weather ? recommend(ruleFor(crop)!, f.weather.days, f.weather.today) : null;
        return { ...f, crop, rec };
      }),
    [data, crops],
  );

  const resting = (data?.fields ?? []).filter((f) => f.resting);
  const counts = ORDER.map((s) => [s, rows.filter((r) => r.rec?.status === s).length] as const).filter(([, n]) => n > 0);
  const source = rows.find((r) => r.weather)?.weather?.source;

  return (
    // The minimum height lets a link scroll all the way here while the forecast is still loading.
    <section ref={section} id="when-to-plant" aria-labelledby="planting-heading" className="mt-3 min-h-dvh scroll-mt-20 space-y-5">
      <div>
        <h2 id="planting-heading" className="text-2xl font-bold text-forest">When to plant</h2>
        <p className="text-stone-600">
          Soil temperature and the 7-day forecast for each field
          {data && `, checked against the crop you plan to plant in ${data.season}`}.
        </p>
      </div>

      {error && <p role="alert" className="text-red-800">{error}</p>}
      {!data && !error && <p className="text-stone-600">Checking soil temperatures…</p>}
      {data && (
        <>
          {counts.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Summary">
              {counts.map(([s, n]) => (
                <li key={s} className={`rounded-full px-3 py-1 text-sm font-semibold ${STATUS[s].badge}`}>
                  {n} {STATUS[s].label.toLowerCase()}
                </li>
              ))}
            </ul>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {rows.map((f) => (
              <FieldCard key={f.id} field={f} onCrop={(c) => setCrops((m) => ({ ...m, [f.id]: c }))} />
            ))}
          </div>
          {resting.length > 0 && (
            <p className="text-sm text-stone-600">
              Resting in {data.season}: {resting.map((f) => f.name).join(", ")}.
            </p>
          )}
        </>
      )}
      <section className={card} aria-labelledby="forecast-heading">
        <h3 id="forecast-heading" className="mb-3 text-lg font-semibold">
          Farm forecast
        </h3>
        <ForecastPanel />
      </section>

      <p className="text-xs text-stone-500">
        Soil temperature is the daily average at about 2 inches{source ? `, from ${source}` : ""}. These are starting
        rules from Cornell planting guidance: corn at 50°F, soybeans in the mid 50s, oats and barley once the ground
        can be worked. Check the field itself before you plant.
      </p>
    </section>
  );
}

function FieldCard({
  field: f,
  onCrop,
}: {
  field: FieldRow & { crop: string; rec: Recommendation | null };
  onCrop: (crop: string) => void;
}) {
  const rule = ruleFor(f.crop)!;
  const days = f.weather ? f.weather.days.slice(f.weather.today, f.weather.today + 7) : [];
  return (
    <section className={`${card} min-w-0 space-y-4`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">
            <Link href={`/fields/${f.id}`} className="text-green-900 hover:underline">
              {f.name}
            </Link>
          </h3>
          <p className="text-sm text-stone-600">{f.acres.toLocaleString()} ac</p>
        </div>
        <label className="flex flex-col text-xs font-semibold text-stone-600">
          {f.plannedCrop === f.crop ? "Planned crop" : "Crop"}
          <select
            value={f.crop}
            onChange={(e) => onCrop(e.target.value)}
            className="mt-1 min-h-11 rounded-md border border-stone-300 bg-white px-2 text-base font-normal text-stone-900"
          >
            {CROP_RULES.map((r) => (
              <option key={r.crop} value={r.crop}>
                {r.crop}
              </option>
            ))}
          </select>
        </label>
      </div>

      {f.rec ? (
        <div>
          <p className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${STATUS[f.rec.status].badge}`}>
              {STATUS[f.rec.status].label}
            </span>
            <span className="font-semibold text-stone-900">{f.rec.headline}</span>
          </p>
          <p className="mt-1 text-sm text-stone-700">{f.rec.reason}</p>
        </div>
      ) : (
        <p className="text-sm text-red-800">{f.weatherError}</p>
      )}

      {days.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[20rem] text-center text-xs">
            <caption className="sr-only">Soil temperature and rain, next 7 days</caption>
            <thead>
              <tr className="text-stone-500">
                <th scope="row" className="py-1 text-left font-medium">
                  Day
                </th>
                {days.map((d, i) => (
                  <th key={d.date} scope="col" className="font-medium">
                    {i === 0 ? "Today" : weekday(d.date)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="py-1 text-left font-medium text-stone-500">
                  Soil
                </th>
                {days.map((d) => (
                  <td key={d.date} className="py-1">
                    <span
                      className={`inline-block min-w-9 rounded px-1 py-0.5 font-semibold ${
                        d.soilF == null
                          ? "text-stone-400"
                          : rule.minSoilF === 0 || d.soilF >= rule.minSoilF
                            ? "bg-green-100 text-green-900"
                            : "bg-sky-100 text-sky-900"
                      }`}
                    >
                      {d.soilF == null ? "—" : `${Math.round(d.soilF)}°`}
                    </span>
                  </td>
                ))}
              </tr>
              <tr className="text-stone-600">
                <th scope="row" className="py-1 text-left font-medium text-stone-500">
                  Rain
                </th>
                {days.map((d) => (
                  <td key={d.date}>{d.rainIn ? `${d.rainIn.toFixed(2)}″` : "–"}</td>
                ))}
              </tr>
            </tbody>
          </table>
          {rule.minSoilF > 0 && (
            <p className="mt-1 text-xs text-stone-500">
              Green: at or above {rule.minSoilF}°F for {rule.crop.toLowerCase()}. Blue: colder.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
