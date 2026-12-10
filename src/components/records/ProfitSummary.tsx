"use client";

import { seasonEconomics, type CostCategory } from "@/lib/profit";
import type { SeasonDetail } from "@/lib/records";
import { categoryLabel } from "@/lib/records";
import { card, signedUsd, usd } from "./format";

const label = (c: CostCategory) => (c === "labor" ? "Labor and custom work" : c === "land" ? "Land" : categoryLabel(c));

export default function ProfitSummary({
  season,
  acres,
  landCostPerAcre,
}: {
  season: SeasonDetail;
  acres: number;
  landCostPerAcre: number | null;
}) {
  const e = seasonEconomics({
    acres,
    yieldBuPerAcre: season.yieldPerAcre,
    pricePerBu: season.pricePerUnit,
    landCostPerAcre,
    inputs: season.inputs,
    labor: season.labor,
  });
  const unit = season.yieldUnit;
  const breakdown = (Object.entries(e.costPerAcreByCategory) as [CostCategory, number][]).sort((a, b) => b[1] - a[1]);
  const profitColor = e.profitPerAcre == null ? "text-stone-900" : e.profitPerAcre >= 0 ? "text-green-800" : "text-red-800";

  return (
    <section className={card} aria-label={`${season.year} profit summary`}>
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div>
          <dt className="text-sm text-stone-600">Revenue per acre</dt>
          <dd className="text-2xl font-bold">{usd(e.revenuePerAcre)}</dd>
        </div>
        <div>
          <dt className="text-sm text-stone-600">Cost per acre</dt>
          <dd className="text-2xl font-bold">{usd(e.totalCostPerAcre)}</dd>
        </div>
        <div>
          <dt className="text-sm text-stone-600">Profit per acre</dt>
          <dd className={`text-2xl font-bold ${profitColor}`}>{signedUsd(e.profitPerAcre)}</dd>
          {e.totalProfit != null && <dd className="text-sm text-stone-600">{signedUsd(e.totalProfit)} on the field</dd>}
        </div>
        <div>
          <dt className="text-sm text-stone-600">Break-even</dt>
          <dd className="text-2xl font-bold">{e.breakEvenPrice != null ? `${usd(e.breakEvenPrice, 2)}/${unit}` : "—"}</dd>
          {e.breakEvenYield != null && (
            <dd className="text-sm text-stone-600">
              or {e.breakEvenYield.toFixed(1)} {unit}/ac at your price
            </dd>
          )}
        </div>
      </dl>
      {e.revenuePerAcre == null && (
        <p className="mt-3 text-sm text-stone-600">Enter the yield and sale price to see revenue and profit.</p>
      )}
      {breakdown.length > 0 && (
        <div className="mt-4 border-t border-stone-100 pt-3">
          <h3 className="mb-2 text-sm font-semibold text-stone-700">Where the money went, per acre</h3>
          <ul className="flex flex-col gap-1.5">
            {breakdown.map(([cat, perAcre]) => (
              <li key={cat} className="grid grid-cols-[10rem_minmax(0,1fr)_5rem] items-center gap-3 text-sm">
                <span>{label(cat)}</span>
                <span className="h-2.5 rounded-full bg-stone-100" aria-hidden="true">
                  <span
                    className="block h-2.5 rounded-full bg-green-700"
                    style={{ width: `${e.totalCostPerAcre ? Math.max(2, (perAcre / e.totalCostPerAcre) * 100) : 0}%` }}
                  />
                </span>
                <span className="text-right">{usd(perAcre, 2)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
