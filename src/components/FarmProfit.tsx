"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FarmSummary } from "@/lib/farmSummary";
import { CostBars, CropTable, FarmTotals, profitClass, TotalsNote } from "./farm/summary";
import { card, send, signedUsd, usd } from "./records/format";

export default function FarmProfit() {
  const [year, setYear] = useState<number | null>(null);
  const [years, setYears] = useState<number[]>([]);
  const [summary, setSummary] = useState<FarmSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    send<{ years: number[]; summary: FarmSummary }>(`/api/farm/summary${year ? `?year=${year}` : ""}`, "GET")
      .then((d) => {
        if (stale) return;
        setYears(d.years);
        setSummary(d.summary);
      })
      .catch((e: Error) => !stale && setError(e.message));
    return () => {
      stale = true;
    };
  }, [year]);

  if (error) return <p className="mx-auto max-w-6xl px-6 py-6 text-red-800">{error}</p>;
  if (!summary) return <p className="mx-auto max-w-6xl px-6 py-6 text-stone-600">Loading…</p>;

  const t = summary.totals;
  const bestAbs = Math.max(1, ...summary.fields.map((f) => Math.abs(f.profitPerAcre ?? 0)));

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#1c2b22]">Farm profit</h1>
          <p className="text-stone-600">Every field for one crop year, best profit per acre first.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Crop year
          <select
            value={summary.year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-base font-normal"
          >
            {(years.includes(summary.year) ? years : [summary.year, ...years]).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className={card} aria-label={`${summary.year} totals`}>
        <FarmTotals totals={t} />
        <TotalsNote summary={summary} />
      </section>

      <section className={card} aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="mb-3 text-lg font-semibold">
          Fields
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs text-stone-600">
                <th scope="col" className="py-2 pr-3 font-semibold">Field</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Map</th>
                <th scope="col" className="py-2 pr-3 font-semibold">Crop</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Acres</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Yield</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Revenue/ac</th>
                <th scope="col" className="py-2 pr-3 text-right font-semibold">Cost/ac</th>
                <th scope="col" className="w-48 py-2 pr-3 font-semibold">Profit/ac</th>
                <th scope="col" className="py-2 text-right font-semibold">Field total</th>
              </tr>
            </thead>
            <tbody>
              {summary.fields.map((f) => (
                <tr key={f.fieldId} className="border-b border-stone-100">
                  <th scope="row" className="py-2 pr-3 text-left font-semibold">
                    <Link href={`/fields/${f.fieldId}`} className="text-green-900 hover:underline">
                      {f.fieldName}
                    </Link>
                  </th>
                  <td className="whitespace-nowrap py-2 pr-3">
                    <Link
                      href={`/map?field=${f.fieldId}`}
                      aria-label={`Show on map: ${f.fieldName}`}
                      className="text-green-900 underline"
                    >
                      Show on map
                    </Link>
                  </td>
                  <td className="py-2 pr-3">{f.crop ?? <span className="text-stone-500">Not planted</span>}</td>
                  <td className="py-2 pr-3 text-right">{f.acres.toFixed(1)}</td>
                  <td className="py-2 pr-3 text-right">{f.yieldPerAcre != null ? `${f.yieldPerAcre} ${f.yieldUnit}` : "—"}</td>
                  <td className="py-2 pr-3 text-right">{usd(f.revenuePerAcre)}</td>
                  <td className="py-2 pr-3 text-right">{f.seasonId ? usd(f.costPerAcre) : "—"}</td>
                  <td className="py-2 pr-3">
                    {f.profitPerAcre != null ? (
                      <span className="flex items-center gap-2">
                        <span className={`w-16 text-right font-semibold ${profitClass(f.profitPerAcre)}`}>{signedUsd(f.profitPerAcre)}</span>
                        <span className="h-2 flex-1 rounded-full bg-stone-100" aria-hidden="true">
                          <span
                            className={`block h-2 rounded-full ${f.profitPerAcre >= 0 ? "bg-green-700" : "bg-red-700"}`}
                            style={{ width: `${(Math.abs(f.profitPerAcre) / bestAbs) * 100}%` }}
                          />
                        </span>
                      </span>
                    ) : f.incomplete ? (
                      <span className="text-amber-800">Needs yield or price</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`py-2 text-right ${profitClass(f.totalProfit)}`}>{signedUsd(f.totalProfit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className={card} aria-labelledby="crops-heading">
          <h2 id="crops-heading" className="mb-3 text-lg font-semibold">
            By crop
          </h2>
          <CropTable crops={summary.byCrop} />
        </section>

        <section className={card} aria-labelledby="costs-heading">
          <h2 id="costs-heading" className="mb-3 text-lg font-semibold">
            Costs per planted acre
          </h2>
          <CostBars summary={summary} />
        </section>
      </div>
    </main>
  );
}
