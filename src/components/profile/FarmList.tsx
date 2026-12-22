"use client";

import { useState, type SubmitEvent } from "react";
import { FARM_TYPES, farmTypeLabel } from "@/lib/farmTypes";
import type { FarmSummary } from "@/lib/profile";
import { card, inputClass, labelClass, primaryButton, send } from "../records/format";
import { openAfterSwitch, switchFarm } from "./switchFarm";

/** The account's farms: which one is showing, switching, and adding another. */
export default function FarmList({ farms, current }: { farms: FarmSummary[]; current: string }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // On success the page reloads, so the buttons stay disabled until it does.
  const run = (work: Promise<unknown>) => {
    setBusy(true);
    setError(null);
    work.catch((e: Error) => {
      setError(e.message);
      setBusy(false);
    });
  };

  const add = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    run(send("/api/farms", "POST", { name, type }).then(() => openAfterSwitch("/profile")));
  };

  return (
    <section className={card} aria-labelledby="farms-heading">
      <h2 id="farms-heading" className="text-lg font-bold text-forest">Your farms</h2>
      <p className="text-sm text-stone-600">Each farm keeps its own records, workers and dashboard. Its type decides which sections and widgets you see.</p>
      <ul className="mt-3 divide-y divide-stone-200">
        {farms.map((f) => (
          <li key={f.id} className="flex min-h-14 items-center justify-between gap-3 py-1">
            <div className="min-w-0">
              <p className="truncate font-semibold">{f.name}</p>
              <p className="text-sm text-stone-600">{farmTypeLabel(f.type)}</p>
            </div>
            {f.id === current ? (
              <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-900">Showing now</span>
            ) : (
              <button type="button" disabled={busy} onClick={() => run(switchFarm(f.id))} aria-label={`Switch to ${f.name}`} className="min-h-11 shrink-0 rounded-lg border border-stone-300 px-4 font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50">
                Switch
              </button>
            )}
          </li>
        ))}
      </ul>
      {adding ? (
        <form onSubmit={add} aria-label="New farm" className="mt-3 grid gap-4 rounded-lg bg-stone-50 p-4 sm:grid-cols-2">
          <label className={labelClass}>
            New farm&apos;s name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoFocus autoComplete="off" className={inputClass} />
          </label>
          <label className={labelClass}>
            Type of farm
            <select value={type} onChange={(e) => setType(e.target.value)} required className={inputClass}>
              <option value="">Choose</option>
              {FARM_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={busy} className={primaryButton}>
              {busy ? "Adding…" : "Add farm"}
            </button>
            <button type="button" onClick={() => setAdding(false)} className="min-h-11 rounded-lg border border-stone-300 px-4">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="mt-2 block min-h-11 font-semibold text-green-900 underline">
          Add another farm
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </section>
  );
}
