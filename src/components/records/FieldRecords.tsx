"use client";

import { useEffect, useState } from "react";
import { CROPS, type FieldDetail, type ProductRow, type SeasonDetail } from "@/lib/records";
import InputLog from "./InputLog";
import LaborLog from "./LaborLog";
import ProfitSummary from "./ProfitSummary";
import SeasonForm from "./SeasonForm";
import { card, inputClass, labelClass, primaryButton, send } from "./format";

export default function FieldRecords({ initialField }: { initialField: FieldDetail }) {
  const [field, setField] = useState(initialField);
  const [seasonId, setSeasonId] = useState<string | null>(initialField.seasons[0]?.id ?? null);
  const [season, setSeason] = useState<SeasonDetail | null>(null);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(initialField.seasons.length === 0);
  const [landCost, setLandCost] = useState(initialField.landCostPerAcre?.toString() ?? "");

  useEffect(() => {
    send<{ products: ProductRow[] }>("/api/products", "GET")
      .then((d) => setProducts(d.products))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!seasonId) return;
    let stale = false;
    send<{ season: SeasonDetail }>(`/api/seasons/${seasonId}`, "GET")
      .then((d) => !stale && setSeason(d.season))
      .catch((e: Error) => !stale && setError(e.message));
    return () => {
      stale = true;
    };
  }, [seasonId]);

  const refreshProducts = () =>
    send<{ products: ProductRow[] }>("/api/products", "GET")
      .then((d) => setProducts(d.products))
      .catch(() => {});

  const saveLandCost = async () => {
    const value = landCost.trim() === "" ? null : Number(landCost);
    if (value === field.landCostPerAcre) return;
    try {
      const d = await send<{ field: FieldDetail }>(`/api/fields/${field.id}`, "PATCH", { landCostPerAcre: value });
      setField(d.field);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onSeasonCreated = (s: SeasonDetail) => {
    setField((f) => ({ ...f, seasons: [{ id: s.id, year: s.year, crop: s.crop }, ...f.seasons].sort((a, b) => b.year - a.year) }));
    setSeason(s);
    setSeasonId(s.id);
    setAdding(false);
  };

  const onSeasonChanged = (s: SeasonDetail) => {
    setSeason(s);
    setField((f) => ({ ...f, seasons: f.seasons.map((x) => (x.id === s.id ? { id: s.id, year: s.year, crop: s.crop } : x)) }));
  };

  const removeSeason = async () => {
    if (!season || !window.confirm(`Delete the ${season.year} season and all its inputs, labor and yield?`)) return;
    try {
      await send(`/api/seasons/${season.id}`, "DELETE");
      const rest = field.seasons.filter((s) => s.id !== season.id);
      setField((f) => ({ ...f, seasons: rest }));
      setSeason(null);
      setSeasonId(rest[0]?.id ?? null);
      setAdding(rest.length === 0);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-forest">{field.name}</h1>
          <p className="text-stone-600">{field.acres.toFixed(1)} tillable acres</p>
        </div>
        <label className={`${labelClass} w-56`}>
          Land cost, $ per acre per year
          <input
            inputMode="decimal"
            value={landCost}
            onChange={(e) => setLandCost(e.target.value)}
            onBlur={saveLandCost}
            placeholder="Rent, or taxes + interest"
            className={inputClass}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}{" "}
          <button type="button" className="underline" onClick={() => setError(null)}>
            Dismiss
          </button>
        </p>
      )}

      <nav aria-label="Seasons" className="flex flex-wrap items-center gap-2">
        {field.seasons.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-current={s.id === seasonId && !adding ? "true" : undefined}
            onClick={() => {
              setAdding(false);
              setSeasonId(s.id);
            }}
            className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${
              s.id === seasonId && !adding ? "border-green-800 bg-green-800 text-white" : "border-stone-300 bg-white text-stone-800"
            }`}
          >
            {s.year} · {s.crop}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="min-h-11 rounded-full border border-dashed border-stone-400 px-4 text-sm font-semibold text-stone-700"
        >
          + New season
        </button>
      </nav>

      {adding && <NewSeason field={field} onCreated={onSeasonCreated} onCancel={field.seasons.length ? () => setAdding(false) : undefined} />}

      {!adding && season && season.id === seasonId && (
        <>
          <ProfitSummary season={season} acres={field.acres} landCostPerAcre={field.landCostPerAcre} />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
            <SeasonForm key={season.id} season={season} onSaved={onSeasonChanged} onDelete={removeSeason} />
            <div className="flex min-w-0 flex-col gap-5">
              <InputLog
                season={season}
                acres={field.acres}
                products={products}
                onChange={(inputs) => {
                  setSeason({ ...season, inputs });
                  refreshProducts();
                }}
              />
              <LaborLog season={season} acres={field.acres} onChange={(labor) => setSeason({ ...season, labor })} />
            </div>
          </div>
        </>
      )}
      {!adding && seasonId && (!season || season.id !== seasonId) && <p className="text-stone-600">Loading season…</p>}
    </main>
  );
}

function NewSeason({
  field,
  onCreated,
  onCancel,
}: {
  field: FieldDetail;
  onCreated: (s: SeasonDetail) => void;
  onCancel?: () => void;
}) {
  const taken = new Set(field.seasons.map((s) => s.year));
  const thisYear = new Date().getFullYear();
  const firstFree = [thisYear, thisYear + 1, thisYear - 1].find((y) => !taken.has(y)) ?? thisYear;
  const [year, setYear] = useState(String(firstFree));
  const [crop, setCrop] = useState<string>(CROPS[0].name);
  const [other, setOther] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const d = await send<{ season: SeasonDetail }>(`/api/fields/${field.id}/seasons`, "POST", {
        year: Number(year),
        crop: crop === "Other" ? other : crop,
      });
      onCreated(d.season);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={`${card} flex flex-col gap-4`}>
      <h2 className="text-lg font-semibold">{field.seasons.length ? "Start a new season" : "Start this field's first season"}</h2>
      <p className="text-sm text-stone-600">
        A season is one crop year on this field. Add past years too, so the app can learn your rotation and costs.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        <label className={labelClass}>
          Crop year
          <input inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} className={inputClass} />
        </label>
        <label className={labelClass}>
          Crop
          <select value={crop} onChange={(e) => setCrop(e.target.value)} className={inputClass}>
            {CROPS.map((c) => (
              <option key={c.name}>{c.name}</option>
            ))}
            <option>Other</option>
          </select>
        </label>
        {crop === "Other" && (
          <label className={labelClass}>
            Crop name
            <input value={other} onChange={(e) => setOther(e.target.value)} className={inputClass} required />
          </label>
        )}
      </div>
      {error && <p className="text-sm text-red-800">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Creating…" : "Create season"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 px-4">
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
