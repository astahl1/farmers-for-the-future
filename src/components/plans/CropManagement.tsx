"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { planCosts } from "@/lib/plans";
import { card, usd } from "../records/format";
import PlantingAlerts from "../PlantingAlerts";
import PlanEditor from "./PlanEditor";
import PlanTable from "./PlanTable";
import { useFarmPlans } from "./useFarmPlans";

/** Field plans with their estimated costs, then when to plant each field. */
export default function CropManagement() {
  const params = useSearchParams();
  const [year, setYear] = useState<number | null>(Number(params.get("year")) || null);
  const [editing, setEditing] = useState<string | null>(params.get("field"));
  const { data, error, setStatus, setPlan } = useFarmPlans(year);
  // Goes up when a plan changes, so the planting advice follows the new crop.
  const [version, setVersion] = useState(0);

  if (error) return <p role="alert" className="mx-auto w-full max-w-6xl px-6 py-6 text-red-800">{error}</p>;
  if (!data) return <p className="mx-auto w-full max-w-6xl px-6 py-6 text-stone-600">Loading…</p>;

  const planned = data.fields.flatMap((f) => (f.plan?.crop ? [{ acres: f.acres, costs: planCosts(f.plan, f.acres) }] : []));
  const sum = (pick: (p: (typeof planned)[number]) => number | null) => planned.reduce((a, p) => a + (pick(p) ?? 0), 0);
  const incomplete = planned.filter((p) => p.costs.missing.length > 0).length;
  const open = data.fields.find((f) => f.fieldId === editing);

  const tiles = [
    { label: "Acres to plant", value: sum((p) => p.acres).toFixed(1) },
    { label: "Seed", value: usd(sum((p) => p.costs.seed)) },
    { label: "Planting", value: usd(sum((p) => p.costs.planting)) },
    { label: "Sprays", value: usd(sum((p) => p.costs.sprayTotal)) },
    { label: "Harvest", value: usd(sum((p) => p.costs.harvest)) },
    { label: "Estimated total", value: usd(sum((p) => p.costs.total)) },
  ];

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-forest">Crop Management</h1>
          <p className="text-stone-600">Plan each field, see what it should cost, and know when to plant. Actual costs stay on Finances.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-semibold text-stone-800">
          Crop year
          <select
            value={data.year}
            onChange={(e) => {
              setYear(Number(e.target.value));
              setEditing(null);
            }}
            className="min-h-11 rounded-md border border-stone-300 bg-white px-3 text-base font-normal"
          >
            {data.years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      {data.fields.length === 0 ? (
        <section className={`${card} text-stone-700`}>
          Add your fields first, then plan them here.{" "}
          <Link href="/map?view=map" className="font-semibold text-green-900 underline">
            Open the property map
          </Link>
        </section>
      ) : (
        <>
          <section className={`${card} text-stone-900`} aria-label={`${data.year} estimates`}>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {tiles.map((t) => (
                <div key={t.label}>
                  <dt className="text-sm text-stone-600">{t.label}</dt>
                  <dd className="text-2xl font-bold">{t.value}</dd>
                </div>
              ))}
            </dl>
            {incomplete > 0 && (
              <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
                {incomplete} planned field{incomplete > 1 ? "s are" : " is"} missing some costs, so the total reads low.
              </p>
            )}
          </section>

          <section className={`${card} text-stone-900`} aria-labelledby="plans-heading">
            <h2 id="plans-heading" className="mb-3 text-lg font-semibold">
              {data.year} plans
            </h2>
            <PlanTable
              rows={data.fields}
              onStatus={setStatus}
              action={(r) => (
                <button
                  type="button"
                  aria-expanded={editing === r.fieldId}
                  onClick={() => setEditing(editing === r.fieldId ? null : r.fieldId)}
                  className="min-h-11 whitespace-nowrap px-2 font-semibold text-green-900 hover:underline"
                >
                  {r.plan ? "Edit plan" : "Add plan"}
                  <span className="sr-only"> for {r.fieldName}</span>
                </button>
              )}
            />
          </section>

          {open && (
            <PlanEditor
              key={`${open.fieldId}-${data.year}`}
              row={open}
              year={data.year}
              onSaved={(plan) => {
                setPlan(open.fieldId, plan);
                setVersion((v) => v + 1);
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          )}

          <PlantingAlerts version={version} />
        </>
      )}
    </main>
  );
}
