"use client";

import { conditionFor, type Forecast } from "@/lib/weather/forecast";

/** The forecast for a task's due date in one line; nothing when the date is past or beyond the forecast. */
export default function DueWeather({ date, forecast }: { date: string | null; forecast: Forecast | null }) {
  const day = date ? forecast?.days.find((d) => d.date === date) : undefined;
  if (!forecast || !day) return null;
  const parts = [
    conditionFor(day.code)?.label,
    day.highF != null && day.lowF != null && `${day.lowF}° to ${day.highF}°F`,
    day.rainChance != null && `${day.rainChance}% chance of rain`,
    day.windMph != null && `wind ${day.windMph} mph`,
  ].filter(Boolean);
  if (!parts.length) return null;
  return (
    <span className="block text-sm font-normal text-stone-600">
      {forecast.demo ? "Sample forecast" : "Forecast"}: {parts.join(", ")}
    </span>
  );
}
