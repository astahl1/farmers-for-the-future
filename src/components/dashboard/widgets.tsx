"use client";

import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import type { FarmSummary } from "@/lib/farmSummary";
import type { WidgetId } from "@/lib/dashboard";
import { planCosts } from "@/lib/plans";
import { recommend, ruleFor } from "@/lib/planting/rules";
import GrantsWidget from "../grants/GrantsWidget";
import { CostBars, CropTable, FarmTotals, profitClass, TotalsNote } from "../farm/summary";
import { HerdSizeWidget, MilkIncomeWidget, MilkQualityWidget, MilkWidget } from "../herd/widgets";
import PlanTable from "../plans/PlanTable";
import { useFarmPlans } from "../plans/useFarmPlans";
import { ORDER, plantable, STATUS, type PlantingData } from "../PlantingAlerts";
import PricesWidget from "../prices/PricesWidget";
import { signedUsd, usd } from "../records/format";
import TasksToAssign from "../tasks/TasksToAssign";
import { useGet } from "../useGet";
import ForecastPanel from "../weather/ForecastPanel";

/** The component behind each widget in src/lib/dashboard.ts. Each one loads its own data. */
export const WIDGET_BODY: Record<WidgetId, ComponentType> = {
  "farm-totals": TotalsWidget,
  weather: ForecastPanel,
  "crop-prices": PricesWidget,
  "field-plans": PlansWidget,
  planting: PlantingWidget,
  "tasks-to-assign": TasksToAssign,
  grants: GrantsWidget,
  "records-to-finish": RecordsWidget,
  "field-profit": FieldProfitWidget,
  "crop-profit": CropProfitWidget,
  costs: CostsWidget,
  herd: HerdSizeWidget,
  milk: MilkWidget,
  "milk-quality": MilkQualityWidget,
  "milk-income": MilkIncomeWidget,
};

const link = "font-semibold text-green-900 hover:underline";
/** Long lists stop here; the full page has the rest. */
const MAX_ROWS = 6;

const Note = ({ children }: { children: ReactNode }) => <p className="text-sm text-stone-600">{children}</p>;

const More = ({ href, children }: { href: string; children: ReactNode }) => (
  <p className="mt-3 text-sm">
    <Link href={href} className={link}>
      {children}
    </Link>
  </p>
);

const AddFields = ({ why }: { why: string }) => (
  <Note>
    <Link href="/map?view=map" className="font-semibold text-green-900 underline">
      Add your fields on the map
    </Link>{" "}
    {why}
  </Note>
);

/** Loads the latest crop year and hands it to the widget. */
function WithSummary({ children }: { children: (summary: FarmSummary) => ReactNode }) {
  const { data, error } = useGet<{ summary: FarmSummary }>("/api/farm/summary");
  if (error && !data) return <p className="text-sm text-red-800">{error}</p>;
  if (!data) return <Note>Loading…</Note>;
  return children(data.summary);
}

function TotalsWidget() {
  return (
    <WithSummary>
      {(s) => (
        <>
          <p className="mb-3 text-sm text-stone-600">{s.year} crop year</p>
          <FarmTotals totals={s.totals} />
          <TotalsNote summary={s} />
          <More href="/farm">See finances</More>
        </>
      )}
    </WithSummary>
  );
}

function RecordsWidget() {
  return (
    <WithSummary>
      {(s) => {
        if (s.fields.length === 0) return <AddFields why="to start keeping records." />;
        const todo = s.fields.filter((f) => !f.seasonId || f.incomplete);
        if (todo.length === 0) return <Note>Every field has its {s.year} crop, yield and price.</Note>;
        return (
          <>
            <ul className="divide-y divide-stone-100">
              {todo.slice(0, MAX_ROWS).map((f) => (
                <li key={f.fieldId} className="flex flex-wrap justify-between gap-x-4 py-2 text-sm">
                  <Link href={`/fields/${f.fieldId}`} className={link}>
                    {f.fieldName}
                  </Link>
                  <span className="text-amber-800">{f.seasonId ? "Needs yield or price" : `No ${s.year} season`}</span>
                </li>
              ))}
            </ul>
            {todo.length > MAX_ROWS && <More href="/farm">See all {todo.length} fields</More>}
          </>
        );
      }}
    </WithSummary>
  );
}

function FieldProfitWidget() {
  return (
    <WithSummary>
      {(s) => {
        const ranked = s.fields.filter((f) => f.profitPerAcre != null);
        if (ranked.length === 0) return <Note>Enter yields and prices to rank your {s.year} fields.</Note>;
        return (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs text-stone-600">
                  <th scope="col" className="py-2 pr-3 font-semibold">Field</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">{s.year} crop</th>
                  <th scope="col" className="py-2 text-right font-semibold">Profit/ac</th>
                </tr>
              </thead>
              <tbody>
                {ranked.slice(0, MAX_ROWS).map((f) => (
                  <tr key={f.fieldId} className="border-b border-stone-100">
                    <th scope="row" className="py-2 pr-3 text-left">
                      <Link href={`/fields/${f.fieldId}`} className={link}>
                        {f.fieldName}
                      </Link>
                    </th>
                    <td className="py-2 pr-3">{f.crop}</td>
                    <td className={`py-2 text-right font-semibold ${profitClass(f.profitPerAcre)}`}>{signedUsd(f.profitPerAcre)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <More href="/farm">See every field</More>
          </>
        );
      }}
    </WithSummary>
  );
}

function CropProfitWidget() {
  return (
    <WithSummary>
      {(s) => (
        <>
          <p className="mb-2 text-sm text-stone-600">{s.year} crop year</p>
          <CropTable crops={s.byCrop} />
        </>
      )}
    </WithSummary>
  );
}

function CostsWidget() {
  return (
    <WithSummary>
      {(s) => (
        <>
          <p className="mb-2 text-sm text-stone-600">{s.year} crop year</p>
          <CostBars summary={s} />
        </>
      )}
    </WithSummary>
  );
}

function PlansWidget() {
  const { data, error, setStatus } = useFarmPlans(null);
  if (error && !data) return <p className="text-sm text-red-800">{error}</p>;
  if (!data) return <Note>Loading…</Note>;
  if (data.fields.length === 0) return <AddFields why="to plan crops, seed and sprays." />;
  const total = data.fields.reduce((a, f) => a + (f.plan ? planCosts(f.plan, f.acres).total : 0), 0);
  return (
    <>
      <p className="mb-2 text-sm text-stone-600">
        {data.year} plans{total > 0 && `, ${usd(total)} estimated so far`}
      </p>
      <PlanTable
        rows={data.fields}
        onStatus={setStatus}
        action={(r) => (
          <Link href={`/crops?field=${r.fieldId}`} className={`${link} inline-flex min-h-11 items-center whitespace-nowrap px-2`}>
            {r.plan ? "Edit plan" : "Add plan"}
            <span className="sr-only"> for {r.fieldName}</span>
          </Link>
        )}
      />
      <More href="/crops">See Crop Management</More>
    </>
  );
}

function PlantingWidget() {
  const { data, error } = useGet<PlantingData>("/api/planting");
  if (error && !data) return <p className="text-sm text-red-800">{error}</p>;
  if (!data) return <Note>Checking soil temperatures…</Note>;
  if (data.fields.length === 0) return <AddFields why="to get planting advice for each one." />;
  const planting = data.fields.filter((f) => !f.resting);
  if (planting.length === 0) return <Note>Every field is resting in {data.season}.</Note>;
  const rows = planting
    .map((f) => {
      const crop = plantable(f.plannedCrop);
      return { ...f, crop, rec: f.weather && recommend(ruleFor(crop)!, f.weather.days, f.weather.today) };
    })
    // Fields to act on first; fields with no weather last.
    .sort((a, b) => (a.rec ? ORDER.indexOf(a.rec.status) : 9) - (b.rec ? ORDER.indexOf(b.rec.status) : 9));
  return (
    <>
      {rows.some((r) => r.weather?.demo) && (
        <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Based on sample weather, not real conditions.</p>
      )}
      <ul className="divide-y divide-stone-100">
        {rows.slice(0, MAX_ROWS).map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
            <span>
              <Link href={`/fields/${f.id}`} className={link}>
                {f.name}
              </Link>
              <span className="text-stone-600"> · {f.crop}</span>
              <span className="block text-stone-600">{f.rec ? f.rec.headline : f.weatherError}</span>
            </span>
            {f.rec && (
              <span className={`rounded-full px-2.5 py-0.5 font-semibold ${STATUS[f.rec.status].badge}`}>{STATUS[f.rec.status].label}</span>
            )}
          </li>
        ))}
      </ul>
      <More href="/crops#when-to-plant">See soil temperatures</More>
    </>
  );
}
