"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { dayName } from "@/lib/planting/rules";
import { conditionFor, type ConditionIcon, type Forecast, type ForecastDay } from "@/lib/weather/forecast";
import { useGet } from "../useGet";

const deg = (n: number | null) => (n == null ? "—" : `${n}°`);
const CLOUD = "M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11.1 3.5 3.5 0 0 0 7 18Z";
const HIGH_CLOUD = "M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 7.1 3.5 3.5 0 0 0 7 14Z";

const SHAPES: Record<ConditionIcon, ReactNode> = {
  sun: (
    <g className="stroke-amber-600">
      <circle cx="12" cy="12" r="4" className="fill-amber-300" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
    </g>
  ),
  partly: (
    <>
      <circle cx="9" cy="8" r="4" className="fill-amber-300 stroke-amber-600" />
      <path d={CLOUD} className="fill-stone-100 stroke-stone-500" />
    </>
  ),
  cloud: <path d={CLOUD} className="fill-stone-200 stroke-stone-500" />,
  fog: <path d="M4 8h16M6 12h12M4 16h16" className="stroke-stone-500" />,
  rain: (
    <>
      <path d={HIGH_CLOUD} className="fill-stone-200 stroke-stone-500" />
      <path d="m8 17-1 3M12.5 17l-1 3M17 17l-1 3" className="stroke-sky-700" />
    </>
  ),
  snow: (
    <>
      <path d={HIGH_CLOUD} className="fill-stone-100 stroke-stone-500" />
      <path d="M8 18v.01M12 18v.01M16 18v.01M10 21v.01M14 21v.01" className="stroke-sky-600" strokeWidth="2.5" />
    </>
  ),
  storm: (
    <>
      <path d={HIGH_CLOUD} className="fill-stone-300 stroke-stone-600" />
      <path d="m12.5 14-2.5 4h3.5l-2 4" className="stroke-amber-600" />
    </>
  ),
};

function Condition({ code, big }: { code: number | null; big?: boolean }) {
  const c = conditionFor(code);
  if (!c) return <span>—</span>;
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={c.label}
      className={big ? "h-14 w-14" : "mx-auto h-7 w-7"}
      fill="none"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>{c.label}</title>
      {SHAPES[c.icon]}
    </svg>
  );
}

/** Today's weather and the two-week outlook for the farm. */
export default function ForecastPanel() {
  const { data, error } = useGet<{ forecast: Forecast | null }>("/api/forecast");
  if (error && !data) return <p className="text-sm text-red-800">{error}</p>;
  if (!data) return <p className="text-sm text-stone-600">Loading the forecast…</p>;
  if (!data.forecast)
    return (
      <p className="text-sm text-stone-600">
        <Link href="/map" className="font-semibold text-green-900 underline">
          Add a field on the map
        </Link>{" "}
        to get the forecast for your farm.
      </p>
    );
  const { days, demo, source } = data.forecast;
  return (
    <div className="space-y-4">
      {demo && (
        <p className="rounded-md bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
          Sample weather, not a real forecast. Don&apos;t plan from it.
        </p>
      )}
      <Today day={days[0]} />
      <Outlook days={days} />
      <p className="text-xs text-stone-500">
        Snow is counted as melted water. Wind is the day&apos;s strongest, with gusts below it. Soil is the daily average at about 2 inches. Days further
        out are less certain.{demo ? "" : ` Forecast from ${source}.`}
      </p>
    </div>
  );
}

function Today({ day: d }: { day: ForecastDay }) {
  const facts = [
    ["Rain / snow", d.rainIn == null ? "—" : `${d.rainIn.toFixed(2)}″`, d.rainChance == null ? "" : `${d.rainChance}% chance`],
    ["Wind", d.windMph == null ? "—" : `${d.windMph} mph`, d.gustMph == null ? "" : `gusts to ${d.gustMph}`],
    ["Soil", d.soilF == null ? "—" : `${d.soilF}°F`, "at 2 inches"],
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
      <div className="flex items-center gap-3">
        <Condition code={d.code} big />
        <div>
          <p className="text-sm text-stone-600">Today, {conditionFor(d.code)?.label.toLowerCase() ?? "conditions unknown"}</p>
          <p className="text-2xl font-bold">
            {deg(d.highF)} <span className="font-normal text-stone-500">/ {deg(d.lowF)}</span>
          </p>
        </div>
      </div>
      <dl className="flex flex-wrap gap-x-10 gap-y-3">
        {facts.map(([label, value, note]) => (
          <div key={label}>
            <dt className="text-sm text-stone-600">{label}</dt>
            <dd className="text-lg font-semibold">{value}</dd>
            <dd className="text-xs text-stone-600">{note}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const rowHead = "sticky left-0 z-10 bg-white py-2 pr-3 text-left font-medium text-stone-600";

function Outlook({ days }: { days: ForecastDay[] }) {
  return (
    // Focusable so the later days can be reached from the keyboard.
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`Next ${days.length} days`}>
      <table className="w-full min-w-[58rem] text-center text-sm">
        <thead>
          <tr>
            <th scope="col" className={rowHead}>
              Day
            </th>
            {days.map((d, i) => {
              const [weekday, date] = dayName(d.date).split(", ");
              return (
                <th key={d.date} scope="col" className="px-1 py-2 font-semibold">
                  {i === 0 ? "Today" : weekday}
                  <span className="block text-xs font-normal text-stone-500">{date}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          <Row label="Sky" days={days} cell={(d) => <Condition code={d.code} />} />
          <Row
            label="High / low"
            days={days}
            cell={(d) => (
              <>
                <span className="font-semibold">{deg(d.highF)}</span>
                <span className="block text-stone-500">{deg(d.lowF)}</span>
              </>
            )}
          />
          <Row
            label="Rain / snow"
            days={days}
            cell={(d) => (
              <span className={d.rainIn ? "font-semibold text-sky-800" : "text-stone-500"}>
                {d.rainIn == null ? "—" : d.rainIn > 0 ? `${d.rainIn.toFixed(2)}″` : "0″"}
                {d.rainChance != null && <span className="block text-xs font-normal">{d.rainChance}%</span>}
              </span>
            )}
          />
          <Row
            label="Wind, mph"
            days={days}
            cell={(d) => (
              <>
                {d.windMph ?? "—"}
                {d.gustMph != null && <span className="block text-xs text-stone-500">{d.gustMph}</span>}
              </>
            )}
          />
          <Row label="Soil" days={days} cell={(d) => deg(d.soilF)} />
        </tbody>
      </table>
    </div>
  );
}

function Row({ label, days, cell }: { label: string; days: ForecastDay[]; cell: (d: ForecastDay) => ReactNode }) {
  return (
    <tr>
      <th scope="row" className={rowHead}>
        {label}
      </th>
      {days.map((d) => (
        <td key={d.date} className="px-1 py-2">
          {cell(d)}
        </td>
      ))}
    </tr>
  );
}
