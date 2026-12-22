"use client";

import { useState } from "react";
import { categoryLabel, INPUT_CATEGORIES, type InputCategoryValue, type InputRow, type ProductRow, type SeasonDetail } from "@/lib/records";
import { card, inputClass, labelClass, primaryButton, send, usd } from "./format";

const lineCost = (r: { rate: number; unitCost: number; acresApplied: number }) => r.rate * r.unitCost * r.acresApplied;

const empty = (acres: number) => ({
  appliedOn: "",
  category: "fertilizer" as InputCategoryValue,
  productName: "",
  rate: "",
  unit: "",
  unitCost: "",
  acresApplied: acres.toFixed(1),
});

export default function InputLog({
  season,
  acres,
  products,
  onChange,
}: {
  season: SeasonDetail;
  acres: number;
  products: ProductRow[];
  onChange: (inputs: InputRow[]) => void;
}) {
  const [form, setForm] = useState(() => empty(acres));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const known = products.filter((p) => p.category === form.category);

  // Picking a saved product fills in its unit and last price.
  const onProduct = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value;
    const p = known.find((x) => x.name === name);
    setForm((f) => ({
      ...f,
      productName: name,
      unit: p ? p.unit : f.unit,
      unitCost: p && p.unitCost != null ? String(p.unitCost) : f.unitCost,
    }));
  };

  const preview =
    Number(form.rate) > 0 && Number(form.unitCost) >= 0 && Number(form.acresApplied) > 0
      ? lineCost({ rate: Number(form.rate), unitCost: Number(form.unitCost), acresApplied: Number(form.acresApplied) })
      : null;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const d = await send<{ input: InputRow }>(`/api/seasons/${season.id}/inputs`, "POST", {
        ...form,
        appliedOn: form.appliedOn || null,
      });
      onChange([...season.inputs, d.input]);
      setForm({ ...empty(acres), category: form.category, appliedOn: form.appliedOn });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row: InputRow) => {
    try {
      await send(`/api/inputs/${row.id}`, "DELETE");
      onChange(season.inputs.filter((r) => r.id !== row.id));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const total = season.inputs.reduce((a, r) => a + lineCost(r), 0);

  return (
    <section className={card} aria-labelledby="inputs-heading">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="inputs-heading" className="text-lg font-semibold">
          Seed, fertilizer and sprays
        </h2>
        <span className="text-sm text-stone-600">{usd(total / acres)} per acre</span>
      </div>

      <div className="relative overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-left text-xs text-stone-600">
              <th scope="col" className="py-2 pr-3 font-semibold">Date</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Type</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Product</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Rate</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Total</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Per acre</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {season.inputs.map((r) => (
              <tr key={r.id} className="border-b border-stone-100">
                <td className="py-2 pr-3 text-stone-600">{r.appliedOn ?? "—"}</td>
                <td className="py-2 pr-3">{categoryLabel(r.category)}</td>
                <td className="py-2 pr-3 font-medium">{r.productName}</td>
                <td className="py-2 pr-3 text-stone-600">
                  {r.rate} {r.unit}/ac × {usd(r.unitCost, 2)}
                  {Math.abs(r.acresApplied - acres) > 0.05 ? ` on ${r.acresApplied} ac` : ""}
                </td>
                <td className="py-2 pr-3 text-right">{usd(lineCost(r))}</td>
                <td className="py-2 pr-3 text-right">{usd(lineCost(r) / acres, 2)}</td>
                <td className="py-2 text-right">
                  <button type="button" onClick={() => remove(r)} aria-label={`Delete ${r.productName}`} className="min-h-11 px-2 text-stone-500 hover:text-red-800">
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {season.inputs.length === 0 && (
              <tr>
                <td colSpan={7} className="py-3 text-stone-600">
                  Nothing logged yet. Add each seed, fertilizer or spray pass below.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <form onSubmit={add} className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-4 sm:grid-cols-4">
        <label className={labelClass}>
          Date
          <input type="date" value={form.appliedOn} onChange={set("appliedOn")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Type
          <select value={form.category} onChange={set("category")} className={inputClass}>
            {INPUT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className={`${labelClass} col-span-2`}>
          Product or job
          <input list="known-products" value={form.productName} onChange={onProduct} className={inputClass} placeholder="e.g. Potash 0-0-60" required />
          <datalist id="known-products">
            {known.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
        </label>
        <label className={labelClass}>
          Rate per acre
          <input inputMode="decimal" value={form.rate} onChange={set("rate")} className={inputClass} placeholder="150" required />
        </label>
        <label className={labelClass}>
          Unit
          <input value={form.unit} onChange={set("unit")} className={inputClass} placeholder="lb, gal, bag" required />
        </label>
        <label className={labelClass}>
          Cost per unit ($)
          <input inputMode="decimal" value={form.unitCost} onChange={set("unitCost")} className={inputClass} placeholder="0.42" required />
        </label>
        <label className={labelClass}>
          Acres applied
          <input inputMode="decimal" value={form.acresApplied} onChange={set("acresApplied")} className={inputClass} required />
        </label>
        <div className="col-span-2 flex items-center justify-between gap-3 sm:col-span-4">
          <span className="text-sm text-stone-700">
            {preview != null ? `= ${usd(preview)} total, ${usd(preview / acres, 2)} per acre` : "Fill in rate and cost to see the total."}
          </span>
          <button type="submit" disabled={busy} className={primaryButton}>
            {busy ? "Adding…" : "Add input"}
          </button>
        </div>
        {error && <p className="col-span-2 text-sm text-red-800 sm:col-span-4">{error}</p>}
      </form>
    </section>
  );
}
