"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FarmSummary } from "@/lib/farmSummary";
import type { CostCategory } from "@/lib/profit";
import { categoryLabel } from "@/lib/records";
import { card, send, signedUsd, usd } from "./records/format";

const catLabel = (c: CostCategory) => (c === "labor" ? "Labor and custom work" : c === "land" ? "Land" : categoryLabel(c));
const profitClass = (n: number | null) => (n == null ? "" : n >= 0 ? "text-green-800" : "text-red-800");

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
  const missing = summary.fields.filter((f) => f.incomplete).length;
  const unplanted = summary.fields.filter((f) => !f.seasonId).length;
  const cats = (Object.entries(t.costPerAcreByCategory) as [CostCategory, number][]).sort((a, b) => b[1] - a[1]);
  const totalPerAcre = cats.reduce((a, [, v]) => a + v, 0);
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
        <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <div>
            <dt className="text-sm text-stone-600">Acres planted</dt>
            <dd className="text-2xl font-bold">{t.acresPlanted.toFixed(1)}</dd>
          </div>
          <div>
            <dt className="text-sm text-stone-600">Revenue</dt>
            <dd className="text-2xl font-bold">{usd(t.revenue)}</dd>
          </div>
          <div>
            <dt className="text-sm text-stone-600">Costs</dt>
            <dd className="text-2xl font-bold">{usd(t.cost)}</dd>
          </div>
          <div>
            <dt className="text-sm text-stone-600">Net profit</dt>
            <dd className={`text-2xl font-bold ${profitClass(t.profit)}`}>{signedUsd(t.profit)}</dd>
            <dd className="text-sm text-stone-600">{t.profitPerAcre != null ? `${signedUsd(t.profitPerAcre)} per acre` : ""}</dd>
          </div>
        </dl>
        {(missing > 0 || unplanted > 0) && (
          <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {missing > 0 &&
              `${missing} field${missing > 1 ? "s still need" : " still needs"} a yield or price. ${missing > 1 ? "Their" : "Its"} costs are counted but revenue isn't yet, so profit reads low until you enter it. `}
            {unplanted > 0 && `${unplanted} field${unplanted > 1 ? "s have" : " has"} no ${summary.year} season.`}
          </p>
        )}
      </section>

      <section className={card} aria-labelledby="fields-heading">
        <h2 id="fields-heading" className="mb-3 text-lg font-semibold">
          Fields
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-left text-xs text-stone-600">
                <th scope="col" className="py-2 pr-3 font-semibold">Field</th>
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
          {summary.byCrop.length === 0 ? (
            <p className="text-sm text-stone-600">Enter yields and prices to compare crops.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs text-stone-600">
                  <th scope="col" className="py-2 pr-3 font-semibold">Crop</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Acres</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Profit/ac</th>
                  <th scope="col" className="py-2 text-right font-semibold">Profit</th>
                </tr>
              </thead>
              <tbody>
                {summary.byCrop.map((c) => (
                  <tr key={c.crop} className="border-b border-stone-100">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold">
                      {c.crop} <span className="font-normal text-stone-500">· {c.fields} field{c.fields > 1 ? "s" : ""}</span>
                    </th>
                    <td className="py-2 pr-3 text-right">{c.acres.toFixed(1)}</td>
                    <td className={`py-2 pr-3 text-right font-semibold ${profitClass(c.profitPerAcre)}`}>{signedUsd(c.profitPerAcre)}</td>
                    <td className={`py-2 text-right ${profitClass(c.profit)}`}>{signedUsd(c.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className={card} aria-labelledby="costs-heading">
          <h2 id="costs-heading" className="mb-3 text-lg font-semibold">
            Costs per planted acre
          </h2>
          {cats.length === 0 ? (
            <p className="text-sm text-stone-600">No costs logged for {summary.year} yet.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {cats.map(([cat, perAcre]) => (
                <li key={cat} className="grid grid-cols-[9rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
                  <span>{catLabel(cat)}</span>
                  <span className="h-2.5 rounded-full bg-stone-100" aria-hidden="true">
                    <span className="block h-2.5 rounded-full bg-green-700" style={{ width: `${Math.max(2, (perAcre / totalPerAcre) * 100)}%` }} />
                  </span>
                  <span className="text-right">{usd(perAcre, 2)}</span>
                </li>
              ))}
              <li className="mt-1 grid grid-cols-[9rem_minmax(0,1fr)_4.5rem] gap-3 border-t border-stone-100 pt-2 text-sm font-semibold">
                <span>Total</span>
                <span />
                <span className="text-right">{usd(totalPerAcre, 2)}</span>
              </li>
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
