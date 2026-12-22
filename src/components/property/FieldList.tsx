"use client";

import Link from "next/link";
import { StatusPicker } from "../plans/PlanTable";
import { useFarmPlans } from "../plans/useFarmPlans";
import { card, primaryButton } from "../records/format";
import { ViewSwitch } from "./Property";

/** Every field with its acres, planting status and a link to where it is on the map. */
export default function FieldList() {
  const { data, error, setStatus } = useFarmPlans(null);
  const fields = data?.fields ?? [];
  const totalAcres = fields.reduce((a, f) => a + f.acres, 0);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-forest">Property</h1>
          <p className="text-stone-600">
            {data ? `${fields.length} field${fields.length === 1 ? "" : "s"} · ${totalAcres.toFixed(1)} acres` : "Your fields"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <ViewSwitch view="list" />
          <Link href="/map?view=map#add-field" className={`${primaryButton} flex items-center`}>
            Add a field
          </Link>
        </div>
      </div>

      {error ? (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      ) : !data ? (
        <p className="text-stone-600">Loading…</p>
      ) : fields.length === 0 ? (
        <section className={`${card} text-stone-700`}>
          No fields yet. Add your first one by its tax map ID, or draw it on the map.
        </section>
      ) : (
        <section className={`${card} max-sm:px-3`} aria-label="Fields">
          {/* relative keeps the screen-reader-only labels inside the scrolling area */}
          <div className="relative overflow-x-auto">
            <table className="w-full text-sm sm:text-base">
              <thead>
                <tr className="border-b border-stone-200 text-left text-xs text-stone-600 sm:text-sm">
                  <th scope="col" className="py-2 pr-3 font-semibold">Field</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold sm:pr-10">Acres</th>
                  <th scope="col" className="py-2 pr-3 font-semibold">Planting status</th>
                  <th scope="col" className="py-2 font-semibold">Map</th>
                </tr>
              </thead>
              <tbody>
                {fields.map((f) => (
                  <tr key={f.fieldId} className="border-b border-stone-100 last:border-0">
                    <th scope="row" className="py-3 pr-3 text-left font-semibold">
                      <Link href={`/fields/${f.fieldId}`} className="text-green-900 hover:underline">
                        {f.fieldName}
                      </Link>
                    </th>
                    <td className="py-3 pr-3 text-right tabular-nums sm:pr-10">{f.acres.toFixed(1)}</td>
                    <td className="py-3 pr-3">
                      <StatusPicker row={f} onStatus={setStatus} />
                    </td>
                    <td className="py-3">
                      <Link
                        href={`/map?field=${f.fieldId}`}
                        aria-label={`Show on map: ${f.fieldName}`}
                        className="inline-flex min-h-11 items-center text-green-900 underline"
                      >
                        Show on map
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
