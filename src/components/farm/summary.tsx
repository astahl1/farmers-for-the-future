import type { CropRow, FarmSummary } from "@/lib/farmSummary";
import type { CostCategory } from "@/lib/profit";
import { categoryLabel } from "@/lib/records";
import { signedUsd, usd } from "../records/format";

/** Pieces of a crop year's results, shared by the Farm finances page and the dashboard. */

const catLabel = (c: CostCategory) => (c === "labor" ? "Labor and custom work" : c === "land" ? "Land" : categoryLabel(c));
export const profitClass = (n: number | null) => (n == null ? "" : n >= 0 ? "text-green-800" : "text-red-800");

export function FarmTotals({ totals: t }: { totals: FarmSummary["totals"] }) {
  return (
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
  );
}

/** Says what is missing from the totals, so a half-entered year isn't mistaken for the result. */
export function TotalsNote({ summary }: { summary: FarmSummary }) {
  const missing = summary.fields.filter((f) => f.incomplete).length;
  const unplanted = summary.fields.filter((f) => !f.seasonId).length;
  if (missing === 0 && unplanted === 0) return null;
  return (
    <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
      {missing > 0 &&
        `${missing} field${missing > 1 ? "s still need" : " still needs"} a yield or price. ${missing > 1 ? "Their" : "Its"} costs are counted but revenue isn't yet, so profit reads low until you enter it. `}
      {unplanted > 0 && `${unplanted} field${unplanted > 1 ? "s have" : " has"} no ${summary.year} season.`}
    </p>
  );
}

export function CropTable({ crops }: { crops: CropRow[] }) {
  if (crops.length === 0)
    return <p className="text-sm text-stone-600">Enter yields and prices to compare crops.</p>;
  return (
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
        {crops.map((c) => (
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
  );
}

export function CostBars({ summary }: { summary: FarmSummary }) {
  const cats = (Object.entries(summary.totals.costPerAcreByCategory) as [CostCategory, number][]).sort((a, b) => b[1] - a[1]);
  const totalPerAcre = cats.reduce((a, [, v]) => a + v, 0);
  if (cats.length === 0)
    return <p className="text-sm text-stone-600">No costs logged for {summary.year} yet.</p>;
  return (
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
  );
}
