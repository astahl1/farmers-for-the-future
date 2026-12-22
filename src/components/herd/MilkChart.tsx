"use client";

import { useEffect, useRef, useState } from "react";
import { milkByDay, shortDate, whole, type MilkDay, type MilkRecord } from "@/lib/herd";

const HEIGHT = 200;
const TOP = 12;
const BOTTOM = 24;
const LEFT = 52;
const RIGHT = 12;

/** Three to six round numbers that span the data. */
function ticks(min: number, max: number): number[] {
  const span = Math.max(max - min, max * 0.02, 1);
  const rough = span / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough)!);
  const low = Math.floor(min / step) * step;
  const high = Math.max(Math.ceil(max / step) * step, low + step);
  return Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
}

/** Runs of days with milk, so the line breaks where nothing was recorded. */
function runs(days: MilkDay[]): number[][] {
  const out: number[][] = [];
  days.forEach((d, i) => {
    if (d.pounds === null) return;
    if (i > 0 && days[i - 1].pounds !== null) out[out.length - 1].push(i);
    else out.push([i]);
  });
  return out;
}

/** Pounds of milk per day for the `days` days ending on `end`. The records table holds the same numbers. */
export default function MilkChart({ records, end, days: length }: { records: MilkRecord[]; end: string; days: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const days = milkByDay(records, end, length);
  const values = days.flatMap((d) => d.pounds ?? []);
  const scale = ticks(Math.min(...values), Math.max(...values));
  const [low, high] = [scale[0], scale[scale.length - 1]];
  const x = (i: number) => LEFT + (i / (length - 1)) * (width - LEFT - RIGHT);
  const y = (v: number) => TOP + (1 - (v - low) / (high - low)) * (HEIGHT - TOP - BOTTOM);
  const day = at === null ? null : days[at];

  const point = (clientX: number) => {
    const inside = clientX - box.current!.getBoundingClientRect().left - LEFT;
    const i = Math.round((inside / (width - LEFT - RIGHT)) * (length - 1));
    setAt(Math.min(length - 1, Math.max(0, i)));
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    setAt((i) => Math.min(length - 1, Math.max(0, (i ?? length - 1) + by)));
  };

  return (
    <figure className="min-w-0">
      <figcaption className="text-sm font-semibold text-stone-700">Pounds of milk per day</figcaption>
      <div
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={`Pounds of milk per day, ${shortDate(days[0].date)} to ${shortDate(end)}. Use the left and right arrow keys to read each day.`}
        className="relative touch-pan-y"
        style={{ height: HEIGHT }}
        onPointerMove={(e) => point(e.clientX)}
        onPointerDown={(e) => point(e.clientX)}
        onPointerLeave={() => setAt(null)}
        onFocus={() => setAt((i) => i ?? length - 1)}
        onBlur={() => setAt(null)}
        onKeyDown={onKeyDown}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden="true" className="block text-xs">
            {scale.map((t) => (
              <g key={t}>
                <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} className="stroke-stone-200" />
                <text x={LEFT - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-stone-600 tabular-nums">
                  {whole(t)}
                </text>
              </g>
            ))}
            <text x={LEFT} y={HEIGHT - 6} className="fill-stone-600">
              {shortDate(days[0].date)}
            </text>
            <text x={width - RIGHT} y={HEIGHT - 6} textAnchor="end" className="fill-stone-600">
              {shortDate(end)}
            </text>
            {at !== null && <line x1={x(at)} x2={x(at)} y1={TOP} y2={HEIGHT - BOTTOM} className="stroke-stone-400" />}
            {runs(days).map((run) =>
              run.length === 1 ? (
                <circle key={run[0]} cx={x(run[0])} cy={y(days[run[0]].pounds!)} r={3} className="fill-green-700" />
              ) : (
                <polyline
                  key={run[0]}
                  points={run.map((i) => `${x(i)},${y(days[i].pounds!)}`).join(" ")}
                  fill="none"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  className="stroke-green-700"
                />
              ),
            )}
            {at !== null && day?.pounds != null && (
              <circle cx={x(at)} cy={y(day.pounds)} r={5} strokeWidth={2} className="fill-green-700 stroke-white" />
            )}
          </svg>
        )}
        {at !== null && day && (
          <div
            role="status"
            className="pointer-events-none absolute top-0 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-sm whitespace-nowrap shadow-md"
            style={x(at) > width / 2 ? { right: width - x(at) + 10 } : { left: x(at) + 10 }}
          >
            <span className="block font-semibold">{day.pounds === null ? "No milk recorded" : `${whole(day.pounds)} lb`}</span>
            {day.pounds !== null && <span className="block text-stone-600">{(day.pounds / day.cows!).toFixed(1)} lb per cow</span>}
            <span className="block text-stone-600">{shortDate(day.date)}</span>
          </div>
        )}
      </div>
    </figure>
  );
}
