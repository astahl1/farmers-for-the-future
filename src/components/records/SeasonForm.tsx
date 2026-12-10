"use client";

import { useState } from "react";
import { CROPS, type SeasonDetail } from "@/lib/records";
import { card, inputClass, labelClass, primaryButton, send } from "./format";

const UNITS = ["bu", "ton", "cwt", "lb"] as const;

export default function SeasonForm({
  season,
  onSaved,
  onDelete,
}: {
  season: SeasonDetail;
  onSaved: (s: SeasonDetail) => void;
  onDelete: () => void;
}) {
  const known = CROPS.some((c) => c.name === season.crop);
  const [form, setForm] = useState({
    crop: known ? season.crop : "Other",
    otherCrop: known ? "" : season.crop,
    variety: season.variety ?? "",
    plantingDate: season.plantingDate ?? "",
    harvestDate: season.harvestDate ?? "",
    yieldPerAcre: season.yieldPerAcre?.toString() ?? "",
    pricePerUnit: season.pricePerUnit?.toString() ?? "",
    yieldUnit: season.yieldUnit,
    notes: season.notes ?? "",
  });
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setStatus("idle");
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("saving");
    setError(null);
    try {
      const d = await send<{ season: SeasonDetail }>(`/api/seasons/${season.id}`, "PATCH", {
        crop: form.crop === "Other" ? form.otherCrop : form.crop,
        variety: form.variety || null,
        plantingDate: form.plantingDate || null,
        harvestDate: form.harvestDate || null,
        yieldPerAcre: form.yieldPerAcre === "" ? null : form.yieldPerAcre,
        pricePerUnit: form.pricePerUnit === "" ? null : form.pricePerUnit,
        yieldUnit: form.yieldUnit,
        notes: form.notes || null,
      });
      onSaved(d.season);
      setStatus("saved");
    } catch (err) {
      setError((err as Error).message);
      setStatus("idle");
    }
  };

  return (
    <form onSubmit={save} className={`${card} flex flex-col gap-4 self-start`}>
      <h2 className="text-lg font-semibold">{season.year} crop and yield</h2>
      <div className="grid grid-cols-2 gap-3">
        <label className={labelClass}>
          Crop
          <select value={form.crop} onChange={set("crop")} className={inputClass}>
            {CROPS.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
            <option>Other</option>
          </select>
        </label>
        {form.crop === "Other" ? (
          <label className={labelClass}>
            Crop name
            <input value={form.otherCrop} onChange={set("otherCrop")} className={inputClass} required />
          </label>
        ) : (
          <label className={labelClass}>
            Variety or hybrid
            <input value={form.variety} onChange={set("variety")} className={inputClass} />
          </label>
        )}
        <label className={labelClass}>
          Planted
          <input type="date" value={form.plantingDate} onChange={set("plantingDate")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Harvested
          <input type="date" value={form.harvestDate} onChange={set("harvestDate")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Yield per acre
          <div className="flex gap-2">
            <input inputMode="decimal" value={form.yieldPerAcre} onChange={set("yieldPerAcre")} className={inputClass} placeholder="e.g. 185" />
            <select value={form.yieldUnit} onChange={set("yieldUnit")} className={`${inputClass} w-24`} aria-label="Yield unit">
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </div>
        </label>
        <label className={labelClass}>
          Price per {form.yieldUnit}
          <input inputMode="decimal" value={form.pricePerUnit} onChange={set("pricePerUnit")} className={inputClass} placeholder="e.g. 4.25" />
        </label>
      </div>
      <label className={labelClass}>
        Notes
        <textarea value={form.notes} onChange={set("notes")} rows={3} className={`${inputClass} py-2`} placeholder="Weather, problems, what to try next year" />
      </label>
      {error && <p className="text-sm text-red-800">{error}</p>}
      <div className="flex items-center justify-between gap-2">
        <button type="submit" disabled={status === "saving"} className={primaryButton}>
          {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : "Save"}
        </button>
        <button type="button" onClick={onDelete} className="min-h-11 px-2 text-sm text-stone-600 hover:text-red-800">
          Delete season
        </button>
      </div>
    </form>
  );
}
