"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { dayName } from "@/lib/planting/rules";
import { conditionFor, type ConditionIcon, type Forecast, type ForecastDay } from "@/lib/weather/forecast";
import type { ForecastPlace } from "@/lib/weather/place";
import { send } from "../records/format";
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

function Condition({ code }: { code: number | null }) {
  const c = conditionFor(code);
  if (!c) return <span>—</span>;
  return (
    <svg
      viewBox="0 0 24 24"
      role="img"
      aria-label={c.label}
      className="mx-auto h-6 w-6"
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

/** The two-week outlook for the farm, one column a day, and the place it is for. */
export default function ForecastPanel() {
  const { data, error, reload } = useGet<{ forecast: Forecast | null; place: ForecastPlace }>("/api/forecast");
  if (error && !data) return <p className="text-sm text-red-800">{error}</p>;
  if (!data) return <p className="text-sm text-stone-600">Loading the forecast…</p>;
  const { forecast, place } = data;
  return (
    <div className="space-y-2">
      <PlaceLine place={place} hasForecast={!!forecast} onSaved={reload}>
        {forecast?.demo && (
          <span className="rounded bg-amber-50 px-2 py-0.5 font-semibold text-amber-900">
            Sample weather, not a real forecast
          </span>
        )}
      </PlaceLine>
      {error && <p className="text-sm text-red-800">{error}</p>}
      {forecast && (
        <>
          <Outlook days={forecast.days} />
          <p className="text-xs text-stone-500">
            Snow counts as melted water. Soil is at about 2 inches. Later days are less certain.
            {forecast.demo ? "" : ` From ${forecast.source}.`}
          </p>
        </>
      )}
    </div>
  );
}

const linkButton = "min-h-9 font-semibold text-green-900 underline disabled:opacity-50";

/** Says where the forecast is for, and lets people change the ZIP code. */
function PlaceLine(props: { place: ForecastPlace; hasForecast: boolean; onSaved: () => void; children: ReactNode }) {
  const { place, hasForecast, onSaved, children } = props;
  const [editing, setEditing] = useState(false);
  const [zip, setZip] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function open() {
    setZip(place.zip ?? place.unusedZip ?? "");
    setError(null);
    setEditing(true);
  }

  async function save(next: string | null) {
    setSaving(true);
    setError(null);
    try {
      await send("/api/forecast/zip", "PUT", { zip: next });
      setEditing(false);
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  if (editing)
    return (
      <form
        className="text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          save(zip);
        }}
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="flex items-center gap-2 font-semibold">
            Weather ZIP code
            <input
              value={zip}
              onChange={(e) => setZip(e.target.value)}
              inputMode="numeric"
              autoComplete="off"
              maxLength={5}
              autoFocus
              disabled={saving}
              className="min-h-9 w-20 rounded-md border border-stone-300 bg-white px-2 text-base font-normal"
            />
          </label>
          <button type="submit" disabled={saving} className="min-h-9 rounded-md bg-green-800 px-3 font-semibold text-white disabled:opacity-50">
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" disabled={saving} className={linkButton} onClick={() => setEditing(false)}>
            Cancel
          </button>
          {place.profileZip && place.from !== "profile" && (
            <button type="button" disabled={saving} className={linkButton} onClick={() => save(null)}>
              Use {place.profileZip} from your profile
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-1 text-red-800">
            {error}
          </p>
        )}
      </form>
    );

  const zipCode = <span className="font-semibold text-stone-900">{place.zip}</span>;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
      <span>
        {!hasForecast ? (
          <>
            {place.unusedZip ? `We couldn't look up ZIP code ${place.unusedZip}. ` : ""}
            Enter a ZIP code or{" "}
            <Link href="/map?view=map" className="font-semibold text-green-900 underline">
              add a field on the map
            </Link>{" "}
            to get your forecast.
          </>
        ) : place.from === "fields" ? (
          <>
            {place.unusedZip ? `We couldn't look up ZIP code ${place.unusedZip}, so this is for ` : "For "}
            {place.zip ? <>ZIP code {zipCode}, where your fields are</> : "the middle of your fields"}
          </>
        ) : (
          <>For ZIP code {zipCode}</>
        )}
      </span>
      <button type="button" className={linkButton} onClick={open}>
        {place.from === "fields" ? "Set ZIP code" : "Change"}
      </button>
      {children}
    </div>
  );
}

const rowHead = "sticky left-0 z-10 bg-white py-1 pr-3 text-left font-medium whitespace-nowrap text-stone-600";
const todayCell = "bg-stone-100";

function Outlook({ days }: { days: ForecastDay[] }) {
  return (
    // Focusable so the later days can be reached from the keyboard.
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={`Next ${days.length} days`}>
      <table className="w-full min-w-[56rem] text-center text-xs">
        <thead>
          <tr>
            <th scope="col" className={rowHead}>
              Day
            </th>
            {days.map((d, i) => {
              const [weekday, date] = dayName(d.date).split(", ");
              return (
                <th key={d.date} scope="col" className={`px-1 py-1 font-semibold ${i === 0 ? `rounded-t-md ${todayCell}` : ""}`}>
                  {i === 0 ? "Today" : weekday}
                  <span className="block font-normal text-stone-500">{date}</span>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          <Row label="Sky" days={days} cell={(d) => <Condition code={d.code} />} />
          <Row
            label="High / low"
            days={days}
            cell={(d) => (
              <>
                <span className="font-semibold">{deg(d.highF)}</span> <span className="text-stone-500">{deg(d.lowF)}</span>
              </>
            )}
          />
          <Row
            label="Rain / snow"
            days={days}
            cell={(d) => (
              <span className={d.rainIn ? "font-semibold text-sky-800" : "text-stone-500"}>
                {d.rainIn == null ? "—" : d.rainIn > 0 ? `${d.rainIn.toFixed(2)}″` : "0″"}
              </span>
            )}
          />
          <Row label="Chance" days={days} cell={(d) => (d.rainChance == null ? "—" : `${d.rainChance}%`)} />
          <Row
            label="Wind / gusts, mph"
            days={days}
            cell={(d) => (
              <>
                {d.windMph ?? "—"} <span className="text-stone-500">/ {d.gustMph ?? "—"}</span>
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
    <tr className="border-t border-stone-100">
      <th scope="row" className={rowHead}>
        {label}
      </th>
      {days.map((d, i) => (
        <td key={d.date} className={`px-1 py-1 whitespace-nowrap ${i === 0 ? todayCell : ""}`}>
          {cell(d)}
        </td>
      ))}
    </tr>
  );
}
