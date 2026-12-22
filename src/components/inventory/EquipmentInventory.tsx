"use client";

import { useEffect, useState } from "react";
import {
  CATEGORIES,
  categoryLabel,
  filterEquipment,
  machineLabel,
  photoUrl,
  STATUSES,
  type Category,
  type EquipmentRow,
  type Inventory,
  type Status,
} from "@/lib/inventory/inventory";
import { card, inputClass, send, usd } from "../records/format";
import EquipmentForm from "./EquipmentForm";
import PhotoButtons from "./PhotoButtons";

const BADGE: Record<Status, string> = {
  working: "bg-green-100 text-green-900",
  repair: "bg-red-100 text-red-900",
  idle: "bg-stone-200 text-stone-800",
};

export default function EquipmentInventory() {
  const [data, setData] = useState<Inventory | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The photos to start a new entry with (none when typing it in), or null when not adding. */
  const [adding, setAdding] = useState<File[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<Category | "">("");

  useEffect(() => {
    send<Inventory>("/api/inventory", "GET").then(setData, (e: Error) => setLoadError(e.message));
  }, []);

  if (loadError) return <p className="mx-auto max-w-6xl px-6 py-6 text-red-800">{loadError}</p>;
  if (!data) return <p className="mx-auto max-w-6xl px-6 py-6 text-stone-600">Loading your inventory…</p>;

  const all = data.equipment;
  const setAll = (change: (list: EquipmentRow[]) => EquipmentRow[]) =>
    setData((d) => d && { ...d, equipment: change(d.equipment).sort((a, b) => a.name.localeCompare(b.name)) });
  const remove = async (e: EquipmentRow) => {
    if (!window.confirm(`Delete "${e.name}" and its photos?`)) return;
    setError(null);
    try {
      await send(`/api/inventory/${e.id}`, "DELETE");
      setAll((list) => list.filter((x) => x.id !== e.id));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const shown = filterEquipment(all, search, category);
  const used = CATEGORIES.filter((c) => all.some((e) => e.category === c.value));
  const worth = all.reduce((sum, e) => sum + (e.value ?? 0), 0);
  const repairs = all.filter((e) => e.status === "repair").length;
  const summary = [`${all.length} ${all.length === 1 ? "item" : "items"}`, worth > 0 && `${usd(worth)} in listed value`, repairs > 0 && `${repairs} ${repairs === 1 ? "needs" : "need"} repair`];
  const addButtons = (
    <div className="flex flex-wrap gap-2">
      <PhotoButtons onFiles={setAdding} main />
      <button type="button" onClick={() => setAdding([])} className="min-h-11 px-3 font-semibold text-green-900 underline">
        Type it in
      </button>
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-forest">Inventory</h1>
          <p className="text-stone-600">{all.length ? summary.filter(Boolean).join(" · ") : "Your tractors, implements, trucks and tools in one list."}</p>
        </div>
        {!adding && all.length > 0 && addButtons}
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {adding && (
        <section className={card}>
          <h2 className="mb-3 text-lg font-semibold">Add equipment</h2>
          <EquipmentForm
            firstPhotos={adding}
            canReadPhotos={data.canReadPhotos}
            onSaved={(saved) => {
              setAll((list) => [...list, saved]);
              setAdding(null);
            }}
            onCancel={() => setAdding(null)}
          />
        </section>
      )}

      {all.length === 0 && !adding && (
        <section className={`${card} space-y-4`}>
          <h2 className="text-xl font-semibold">Start with a photo</h2>
          <p className="max-w-prose text-stone-700">
            {data.canReadPhotos
              ? "Take a picture of a machine and its type, make and model are filled in for you to check. Add a close-up of the ID plate to get the serial number too."
              : "Take a picture of a machine, add its details, and save it to your list."}
          </p>
          {addButtons}
        </section>
      )}

      {all.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_16rem]">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search your inventory" placeholder="Search by name, make, model or serial number" className={inputClass} />
          <select value={category} onChange={(e) => setCategory(e.target.value as Category | "")} aria-label="Show one type" className={inputClass}>
            <option value="">All types</option>
            {used.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {all.length > 0 && shown.length === 0 && <p className="text-stone-600">Nothing matches. Try another search or type.</p>}

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((e) =>
          editing === e.id ? (
            <li key={e.id} className={`${card} sm:col-span-2 lg:col-span-3`}>
              <h2 className="mb-3 text-lg font-semibold">Edit {e.name}</h2>
              <EquipmentForm
                equipment={e}
                canReadPhotos={data.canReadPhotos}
                onSaved={(saved) => {
                  setAll((list) => list.map((x) => (x.id === saved.id ? saved : x)));
                  setEditing(null);
                }}
                onCancel={() => setEditing(null)}
              />
            </li>
          ) : (
            <EquipmentCard key={e.id} equipment={e} onEdit={() => setEditing(e.id)} onDelete={() => remove(e)} />
          ),
        )}
      </ul>
    </main>
  );
}

function EquipmentCard({ equipment: e, onEdit, onDelete }: { equipment: EquipmentRow; onEdit: () => void; onDelete: () => void }) {
  const machine = machineLabel(e);
  const [main, ...others] = e.photoIds;
  const facts = [
    e.serialNumber && ["Serial no.", e.serialNumber],
    e.hours != null && ["Hours", e.hours.toLocaleString("en-US")],
    e.value != null && ["Worth", usd(e.value)],
  ].filter((f): f is [string, string] => !!f);
  return (
    <li className="flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white">
      {main ? (
        <a href={photoUrl(main)} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element -- private photos, already thumbnail size */}
          <img src={photoUrl(main, "thumb")} alt={`Photo of ${e.name}`} loading="lazy" className="aspect-[4/3] w-full bg-stone-200 object-cover" />
        </a>
      ) : (
        <div className="grid aspect-[4/3] place-items-center bg-stone-200 text-sm text-stone-600">No photo yet</div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-lg font-semibold">{e.name}</h2>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE[e.status]}`}>{STATUSES.find((s) => s.value === e.status)?.label}</span>
        </div>
        <p className="text-sm text-stone-600">
          {categoryLabel(e.category)}
          {machine && ` · ${machine}`}
        </p>
        {facts.length > 0 && (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 text-sm">
            {facts.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-stone-600">{k}</dt>
                <dd className="break-words font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        {e.notes && <p className="whitespace-pre-line break-words text-sm text-stone-700">{e.notes}</p>}
        <div className="mt-auto flex flex-wrap items-center gap-1 text-sm font-semibold">
          <button type="button" onClick={onEdit} aria-label={`Edit ${e.name}`} className="-ml-2 min-h-11 px-2 text-green-900">
            Edit
          </button>
          <button type="button" onClick={onDelete} aria-label={`Delete ${e.name}`} className="min-h-11 px-2 text-stone-600 hover:text-red-800">
            Delete
          </button>
          {others.map((id, i) => (
            <a key={id} href={photoUrl(id)} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center px-2 text-green-900 underline">
              Photo {i + 2}
            </a>
          ))}
        </div>
      </div>
    </li>
  );
}
