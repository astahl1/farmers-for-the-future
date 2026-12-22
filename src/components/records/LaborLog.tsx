"use client";

import { useState } from "react";
import type { LaborRow, SeasonDetail } from "@/lib/records";
import { card, inputClass, labelClass, primaryButton, send, usd } from "./format";

const OPERATIONS = ["Tillage", "Planting", "Spraying", "Fertilizer application", "Scouting", "Harvest", "Hauling", "Baling"];
const lineCost = (r: { hours: number; hourlyRate: number; customCost: number }) => r.hours * r.hourlyRate + r.customCost;
const empty = { performedOn: "", operation: "", hours: "", hourlyRate: "", customCost: "" };

export default function LaborLog({
  season,
  acres,
  onChange,
}: {
  season: SeasonDetail;
  acres: number;
  onChange: (labor: LaborRow[]) => void;
}) {
  // Keep the last hourly rate so the farmer types it once.
  const lastRate = season.labor.at(-1)?.hourlyRate;
  const [form, setForm] = useState({ ...empty, hourlyRate: lastRate ? String(lastRate) : "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const d = await send<{ labor: LaborRow }>(`/api/seasons/${season.id}/labor`, "POST", {
        performedOn: form.performedOn || null,
        operation: form.operation,
        hours: form.hours || 0,
        hourlyRate: form.hourlyRate || 0,
        customCost: form.customCost || 0,
      });
      onChange([...season.labor, d.labor]);
      setForm({ ...empty, hourlyRate: form.hourlyRate });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: LaborRow) => {
    try {
      await send(`/api/labor/${row.id}`, "DELETE");
      onChange(season.labor.filter((r) => r.id !== row.id));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const hours = season.labor.reduce((a, r) => a + r.hours, 0);
  const total = season.labor.reduce((a, r) => a + lineCost(r), 0);

  return (
    <section className={card} aria-labelledby="labor-heading">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="labor-heading" className="text-lg font-semibold">
          Hours and custom work
        </h2>
        <span className="text-sm text-stone-600">
          {hours.toFixed(1)} hours · {usd(total / acres)} per acre
        </span>
      </div>

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-left text-xs text-stone-600">
              <th scope="col" className="py-2 pr-3 font-semibold">Date</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Job</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Hours</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Custom hire</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Total</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {season.labor.map((r) => (
              <tr key={r.id} className="border-b border-stone-100">
                <td className="py-2 pr-3 text-stone-600">{r.performedOn ?? "—"}</td>
                <td className="py-2 pr-3 font-medium">{r.operation}</td>
                <td className="py-2 pr-3 text-stone-600">
                  {r.hours ? `${r.hours} h × ${usd(r.hourlyRate, 2)}` : "—"}
                </td>
                <td className="py-2 pr-3 text-right">{r.customCost ? usd(r.customCost) : "—"}</td>
                <td className="py-2 pr-3 text-right">{usd(lineCost(r))}</td>
                <td className="py-2 text-right">
                  <button type="button" onClick={() => remove(r)} aria-label={`Delete ${r.operation}`} className="min-h-11 px-2 text-stone-500 hover:text-red-800">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {season.labor.length === 0 && (
              <tr>
                <td colSpan={6} className="py-3 text-stone-600">
                  No hours logged yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={add} className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-4 sm:grid-cols-5">
        <label className={labelClass}>
          Date
          <input type="date" value={form.performedOn} onChange={set("performedOn")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Job
          <input list="operations" value={form.operation} onChange={set("operation")} className={inputClass} placeholder="Planting" required />
          <datalist id="operations">
            {OPERATIONS.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </label>
        <label className={labelClass}>
          Hours
          <input inputMode="decimal" value={form.hours} onChange={set("hours")} className={inputClass} placeholder="6" />
        </label>
        <label className={labelClass}>
          $ per hour
          <input inputMode="decimal" value={form.hourlyRate} onChange={set("hourlyRate")} className={inputClass} placeholder="25" />
        </label>
        <label className={labelClass}>
          Custom hire ($)
          <input inputMode="decimal" value={form.customCost} onChange={set("customCost")} className={inputClass} placeholder="0" />
        </label>
        <div className="col-span-2 flex justify-end sm:col-span-5">
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Adding…" : "Add hours"}
          </button>
        </div>
        {error && <p className="col-span-2 text-sm text-red-800 sm:col-span-5">{error}</p>}
      </form>
    </section>
  );
}
