"use client";

import { useState } from "react";
import type { PolygonGeometry } from "@/lib/geo";
import { NYS_PUBLIC_COUNTIES } from "@/lib/parcels/nys";

export interface FoundParcel {
  apn: string;
  ownerName: string | null;
  deededAcres: number | null;
  mappedAcres: number | null;
  county: string | null;
  municipality: string | null;
  swis: string | null;
  description: string | null;
  geometry: PolygonGeometry | null;
}

interface Props {
  /** Show these parcels on the map, or clear the preview with []. */
  onPreview: (parcels: FoundParcel[], focus?: FoundParcel) => void;
  /** Called after a parcel (and maybe a field) was saved. */
  onAdded: (result: { parcel: unknown; field: unknown | null }) => void;
}

const inputClass = "min-h-11 rounded-md border border-stone-300 bg-white px-3 font-normal";

export default function ParcelSearch({ onPreview, onAdded }: Props) {
  const [county, setCounty] = useState("Steuben");
  const [town, setTown] = useState("");
  const [apn, setApn] = useState("");
  const [results, setResults] = useState<FoundParcel[] | null>(null);
  const [picked, setPicked] = useState<FoundParcel | null>(null);
  const [fieldName, setFieldName] = useState("");
  const [makeField, setMakeField] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    setResults(null);
    setPicked(null);
    onPreview([]);
    try {
      const res = await fetch("/api/parcels/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: "NY", county, municipality: town || undefined, apn }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Search failed.");
      const found: FoundParcel[] = body.parcels;
      setResults(found);
      onPreview(found);
      if (found.length === 1) pick(found[0]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pick = (p: FoundParcel) => {
    setPicked(p);
    setFieldName(p.apn);
    onPreview(results ?? [p], p);
  };

  const add = async () => {
    if (!picked) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/parcels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          state: "NY",
          county,
          municipality: town || undefined,
          apn: picked.apn,
          swis: picked.swis ?? undefined,
          fieldName: makeField && fieldName.trim() ? fieldName.trim() : undefined,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not add the parcel.");
      onAdded(body);
      onPreview([]);
      setNotice(`Added parcel ${picked.apn}${body.field ? ` and field ${body.field.name}` : ""}.`);
      setResults(null);
      setPicked(null);
      setApn("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={search} className="flex flex-col gap-3">
        <p className="text-sm text-stone-600">
          New York pilot: find your land by its tax map ID (print key), as shown on your tax bill, e.g.{" "}
          <span className="font-mono">123.00-1-5</span>.
        </p>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          County
          <select value={county} onChange={(e) => setCounty(e.target.value)} className={inputClass}>
            {NYS_PUBLIC_COUNTIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Town or city <span className="font-normal text-stone-600">(optional, narrows the search)</span>
          <input value={town} onChange={(e) => setTown(e.target.value)} placeholder="e.g. Bath" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Tax map ID
          <input
            value={apn}
            onChange={(e) => setApn(e.target.value)}
            placeholder="123.00-1-5"
            className={`${inputClass} font-mono`}
            required
          />
        </label>
        <button
          type="submit"
          disabled={busy || !apn.trim()}
          className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white disabled:opacity-50"
        >
          {busy && !picked ? "Searching…" : "Find parcel"}
        </button>
        <p className="text-xs text-stone-500">
          Counties not listed don&apos;t share parcel maps with the state yet; draw those fields on the map.
        </p>
      </form>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {notice && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">{notice}</p>}

      {results && results.length === 0 && (
        <p className="text-sm text-stone-600">
          No parcel with that tax map ID in {county} County. Check the ID on your tax bill, including dots and dashes.
        </p>
      )}

      {results && results.length > 1 && (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-semibold">That ID is used in {results.length} towns. Pick yours:</p>
          {results.map((p) => (
            <button
              key={`${p.swis}-${p.apn}`}
              type="button"
              onClick={() => pick(p)}
              className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm ${picked === p ? "border-green-800 bg-green-50" : "border-stone-200"}`}
            >
              <span className="font-semibold">{p.municipality ?? "Unknown town"}</span> · {p.ownerName ?? "owner not shared"}
            </button>
          ))}
        </div>
      )}

      {picked && (
        <div className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <div>
            <p className="font-semibold">
              Parcel {picked.apn}
              {picked.municipality ? `, ${picked.municipality}` : ""}
            </p>
            <p className="text-stone-700">Owner: {picked.ownerName ?? "not shared by county"}</p>
            <p className="text-stone-700">
              {picked.deededAcres != null ? `${picked.deededAcres} deeded acres` : "Deeded acres not listed"}
              {picked.mappedAcres != null ? ` · ${picked.mappedAcres} mapped acres` : ""}
            </p>
            {picked.description && <p className="text-stone-600">{picked.description}</p>}
            {!picked.geometry && <p className="text-amber-900">No boundary on file; you can still save the record.</p>}
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={makeField} onChange={(e) => setMakeField(e.target.checked)} className="h-5 w-5" />
            Also create a field from this parcel
          </label>
          {makeField && (
            <label className="flex flex-col gap-1 font-semibold">
              Field name
              <input value={fieldName} onChange={(e) => setFieldName(e.target.value)} className={inputClass} />
            </label>
          )}
          <button
            type="button"
            onClick={add}
            disabled={busy || (makeField && !fieldName.trim())}
            className="min-h-11 rounded-lg bg-green-800 font-semibold text-white disabled:opacity-50"
          >
            {busy ? "Adding…" : "Add to my farm"}
          </button>
        </div>
      )}
    </div>
  );
}
