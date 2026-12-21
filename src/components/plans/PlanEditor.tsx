"use client";

import { useEffect, useRef, useState } from "react";
import {
  planCosts,
  planInput,
  SEED_DEFAULTS,
  seedNeed,
  SPRAY_CATEGORIES,
  type FieldPlan,
  type FieldPlanRow,
  type SeedUnit,
  type SprayCategory,
} from "@/lib/plans";
import { CROPS, type ProductRow } from "@/lib/records";
import { card, inputClass, labelClass, primaryButton, send, usd } from "../records/format";

const REST = "__rest";
const OTHER = "__other";
const text = (v: string | number | null | undefined) => (v == null ? "" : String(v));

const newSpray = {
  sprayOn: "",
  category: "herbicide" as SprayCategory,
  productName: "",
  rate: "",
  unit: "",
  unitCost: "",
  applicationCostPerAcre: "",
  acres: "",
};
type SprayForm = typeof newSpray;

const toForm = (p: FieldPlan | null) => {
  const listed = CROPS.some((c) => c.name === p?.crop);
  return {
    choice: !p ? "" : !p.crop ? REST : listed ? p.crop : OTHER,
    otherCrop: p?.crop && !listed ? p.crop : "",
    variety: text(p?.variety),
    plantingDate: text(p?.plantingDate),
    plantingCostPerAcre: text(p?.plantingCostPerAcre),
    seedRate: text(p?.seedRate),
    seedUnit: (p?.seedUnit ?? "seeds") as SeedUnit,
    seedPerBag: text(p?.seedPerBag),
    seedBagCost: text(p?.seedBagCost),
    harvestDate: text(p?.harvestDate),
    harvestCostPerAcre: text(p?.harvestCostPerAcre),
    notes: text(p?.notes),
  };
};
type Form = ReturnType<typeof toForm>;

export default function PlanEditor({
  row,
  year,
  onSaved,
  onCancel,
}: {
  row: FieldPlanRow;
  year: number;
  onSaved: (plan: FieldPlan | null) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(() => toForm(row.plan));
  const [sprays, setSprays] = useState<(SprayForm & { key: number })[]>(() =>
    (row.plan?.sprays ?? []).map((s, i) => ({
      key: i,
      sprayOn: text(s.sprayOn),
      category: s.category,
      productName: s.productName,
      rate: text(s.rate),
      unit: text(s.unit),
      unitCost: text(s.unitCost),
      applicationCostPerAcre: text(s.applicationCostPerAcre),
      acres: text(s.acres),
    })),
  );
  const nextKey = useRef(sprays.length);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const top = useRef<HTMLElement>(null);

  useEffect(() => {
    top.current?.scrollIntoView({ block: "start" });
    send<{ products: ProductRow[] }>("/api/products", "GET")
      .then((d) => setProducts(d.products))
      .catch(() => {});
  }, []);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  // A new crop brings its usual seeding rate, and seed details of the old crop no longer apply.
  const pickCrop = (choice: string) => {
    const d = SEED_DEFAULTS[choice];
    setForm((f) => ({
      ...f,
      choice,
      variety: "",
      seedRate: text(d?.rate),
      seedUnit: d?.unit ?? f.seedUnit,
      seedPerBag: text(d?.perBag),
      seedBagCost: "",
    }));
  };

  const setSpray = (key: number, patch: Partial<SprayForm>) => setSprays((all) => all.map((s) => (s.key === key ? { ...s, ...patch } : s)));

  // Picking a product used before fills in its unit and last price.
  const pickProduct = (key: number, category: SprayCategory, name: string) => {
    const p = products.find((x) => x.category === category && x.name === name);
    setSpray(key, { productName: name, ...(p ? { unit: p.unit, unitCost: text(p.unitCost) } : {}) });
  };

  const growing = form.choice !== "" && form.choice !== REST;
  const draft = {
    ...form,
    year,
    crop: form.choice === REST ? null : form.choice === OTHER ? form.otherCrop : form.choice,
    sprays: growing ? sprays : [],
  };
  // Price unfinished sprays too, so the running total keeps up while typing.
  const preview = planInput.safeParse({ ...draft, crop: draft.crop || "?", sprays: draft.sprays.map((s) => ({ ...s, productName: s.productName || "?" })) });
  const costs = growing && preview.success ? planCosts(preview.data, row.acres) : null;
  const seed = growing && preview.success ? seedNeed(preview.data, row.acres) : null;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.choice === OTHER && !form.otherCrop.trim()) return setError("Name the crop.");
    setBusy(true);
    setError(null);
    try {
      const d = await send<{ plan: FieldPlan }>(`/api/fields/${row.fieldId}/plan`, "PUT", draft);
      const byDate = [...d.plan.sprays].sort((a, b) => (a.sprayOn ?? "9999").localeCompare(b.sprayOn ?? "9999"));
      onSaved({ ...d.plan, sprays: byDate });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the ${year} plan for ${row.fieldName}?`)) return;
    setBusy(true);
    try {
      await send(`/api/fields/${row.fieldId}/plan?year=${year}`, "DELETE");
      onSaved(null);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const hint = "text-sm text-stone-700";
  const heading = "mb-3 text-base font-semibold";

  return (
    <section ref={top} className={`${card} text-stone-900`} aria-labelledby="editor-heading">
      <h2 id="editor-heading" className="mb-4 text-lg font-semibold">
        {year} plan for {row.fieldName} <span className="font-normal text-stone-600">· {row.acres.toFixed(1)} ac</span>
      </h2>
      <form onSubmit={save} className="flex flex-col gap-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className={labelClass}>
            Crop to plant
            <select value={form.choice} onChange={(e) => pickCrop(e.target.value)} className={inputClass} required>
              <option value="" disabled>
                Pick a crop
              </option>
              {CROPS.map((c) => (
                <option key={c.name}>{c.name}</option>
              ))}
              <option value={OTHER}>Other crop</option>
              <option value={REST}>Rest this field</option>
            </select>
          </label>
          {form.choice === OTHER && (
            <label className={labelClass}>
              Crop name
              <input value={form.otherCrop} onChange={set("otherCrop")} maxLength={60} className={inputClass} required />
            </label>
          )}
          {growing && (
            <>
              <label className={labelClass}>
                Variety
                <input value={form.variety} onChange={set("variety")} maxLength={80} className={inputClass} placeholder="Optional" />
              </label>
              <label className={labelClass}>
                Planting date (estimate)
                <input type="date" value={form.plantingDate} onChange={set("plantingDate")} className={inputClass} />
              </label>
              <label className={labelClass}>
                Planting cost ($ per acre)
                <input inputMode="decimal" value={form.plantingCostPerAcre} onChange={set("plantingCostPerAcre")} className={inputClass} placeholder="Fuel, labor or custom hire" />
              </label>
            </>
          )}
        </div>

        {growing && (
          <>
            <fieldset>
              <legend className={heading}>Seed</legend>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <label className={labelClass}>
                  Seeding rate per acre
                  <input inputMode="decimal" value={form.seedRate} onChange={set("seedRate")} className={inputClass} />
                </label>
                <label className={labelClass}>
                  Measured in
                  <select value={form.seedUnit} onChange={set("seedUnit")} className={inputClass}>
                    <option value="seeds">seeds</option>
                    <option value="lb">lb</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {form.seedUnit === "lb" ? "Pounds" : "Seeds"} per bag
                  <input inputMode="decimal" value={form.seedPerBag} onChange={set("seedPerBag")} className={inputClass} />
                </label>
                <label className={labelClass}>
                  Price per bag ($)
                  <input inputMode="decimal" value={form.seedBagCost} onChange={set("seedBagCost")} className={inputClass} />
                </label>
              </div>
              <p className={`${hint} mt-2`} aria-live="polite">
                {seed
                  ? `You need ${seed.amount.toLocaleString("en-US", { maximumFractionDigits: 0 })} ${form.seedUnit}${
                      seed.bags != null ? `, or ${seed.bags.toLocaleString("en-US")} bag${seed.bags === 1 ? "" : "s"}` : ""
                    }${costs?.seed != null ? `, about ${usd(costs.seed)}` : ""}. `
                  : "Enter a rate to see how much seed you need. "}
                {SEED_DEFAULTS[form.choice] && "The starting rate is typical for this crop, so check it against your seed tag."}
              </p>
            </fieldset>

            <fieldset>
              <legend className={heading}>Spray program</legend>
              <div className="flex flex-col gap-3">
                {sprays.map((s, i) => {
                  const c = costs?.sprays[i];
                  return (
                    <div key={s.key} role="group" aria-label={`Spray ${i + 1}`} className="grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-4 lg:grid-cols-4">
                      <label className={labelClass}>
                        Date (estimate)
                        <input type="date" value={s.sprayOn} onChange={(e) => setSpray(s.key, { sprayOn: e.target.value })} className={inputClass} />
                      </label>
                      <label className={labelClass}>
                        Type
                        <select value={s.category} onChange={(e) => setSpray(s.key, { category: e.target.value as SprayCategory })} className={inputClass}>
                          {SPRAY_CATEGORIES.map((x) => (
                            <option key={x.value} value={x.value}>
                              {x.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className={`${labelClass} col-span-2`}>
                        Product
                        <input
                          list={`plan-products-${s.key}`}
                          value={s.productName}
                          onChange={(e) => pickProduct(s.key, s.category, e.target.value)}
                          maxLength={120}
                          className={inputClass}
                          required
                        />
                        <datalist id={`plan-products-${s.key}`}>
                          {products.filter((p) => p.category === s.category).map((p) => (
                            <option key={p.id} value={p.name} />
                          ))}
                        </datalist>
                      </label>
                      <label className={labelClass}>
                        Rate per acre
                        <input inputMode="decimal" value={s.rate} onChange={(e) => setSpray(s.key, { rate: e.target.value })} className={inputClass} />
                      </label>
                      <label className={labelClass}>
                        Unit
                        <input value={s.unit} onChange={(e) => setSpray(s.key, { unit: e.target.value })} maxLength={20} className={inputClass} placeholder="fl oz, pt, gal" />
                      </label>
                      <label className={labelClass}>
                        Price per {s.unit.trim() || "unit"} ($)
                        <input inputMode="decimal" value={s.unitCost} onChange={(e) => setSpray(s.key, { unitCost: e.target.value })} className={inputClass} />
                      </label>
                      <label className={labelClass}>
                        Spraying cost ($ per acre)
                        <input
                          inputMode="decimal"
                          value={s.applicationCostPerAcre}
                          onChange={(e) => setSpray(s.key, { applicationCostPerAcre: e.target.value })}
                          className={inputClass}
                          placeholder="Optional"
                        />
                      </label>
                      <label className={labelClass}>
                        Acres
                        <input
                          inputMode="decimal"
                          value={s.acres}
                          onChange={(e) => setSpray(s.key, { acres: e.target.value })}
                          className={inputClass}
                          placeholder={`Whole field, ${row.acres.toFixed(1)}`}
                        />
                      </label>
                      <div className="col-span-2 flex items-center justify-between gap-3 self-end lg:col-span-3">
                        <span className={hint}>{c != null ? `About ${usd(c)}` : "Enter a rate and price to see the cost."}</span>
                        <button
                          type="button"
                          onClick={() => setSprays((all) => all.filter((x) => x.key !== s.key))}
                          className="min-h-11 px-2 text-sm font-semibold text-stone-600 hover:text-red-800"
                        >
                          Remove<span className="sr-only"> spray {i + 1}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSprays((all) => [...all, { ...newSpray, key: nextKey.current++ }])}
                  className="min-h-11 self-start rounded-lg border border-stone-400 px-4 text-sm font-semibold text-stone-800"
                >
                  Add a spray
                </button>
              </div>
            </fieldset>

            <fieldset>
              <legend className={heading}>Harvest</legend>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className={labelClass}>
                  Harvest date (estimate)
                  <input type="date" value={form.harvestDate} onChange={set("harvestDate")} className={inputClass} />
                </label>
                <label className={labelClass}>
                  Harvest cost ($ per acre)
                  <input inputMode="decimal" value={form.harvestCostPerAcre} onChange={set("harvestCostPerAcre")} className={inputClass} placeholder="Fuel, labor or custom hire" />
                </label>
              </div>
            </fieldset>
          </>
        )}

        <label className={labelClass}>
          Notes
          <textarea value={form.notes} onChange={set("notes")} maxLength={2000} rows={2} className={`${inputClass} py-2`} />
        </label>

        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 pt-4">
          <p className="font-semibold" aria-live="polite">
            {costs && `Estimated so far: ${usd(costs.total)} (${usd(costs.total / row.acres)} per acre)`}
          </p>
          <div className="flex flex-wrap gap-2">
            {row.plan && (
              <button type="button" onClick={remove} disabled={busy} className="min-h-11 px-3 font-semibold text-red-800">
                Delete plan
              </button>
            )}
            <button type="button" onClick={onCancel} className="min-h-11 px-3 font-semibold text-stone-700">
              Cancel
            </button>
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Saving…" : "Save plan"}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
