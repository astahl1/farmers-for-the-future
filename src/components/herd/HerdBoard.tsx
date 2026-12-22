"use client";

import { useCallback, useEffect, useState } from "react";
import { firstDay, HERD_GROUPS, herdTotal, perCow, shortDate, whole, type DairyRate, type HerdCount, type HerdData, type MilkRecord } from "@/lib/herd";
import { localDate } from "@/lib/tasks";
import { card, primaryButton, send, usd } from "../records/format";
import { HerdFigures, MarginFigures, MilkFigures, QualityFigures } from "./figures";
import { HerdCountForm, MilkForm, RateForm } from "./forms";
import MilkChart from "./MilkChart";

const RANGES = [
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "1 year" },
];
/** Rows shown before "Show all". */
const FIRST_ROWS = 14;

const rowButton = "min-h-11 px-2 text-sm font-semibold";
const th = "px-2 py-2 text-right font-semibold first:pl-0 first:text-left";
const td = "px-2 text-right tabular-nums";
/** Columns phones leave out, so Edit and Delete stay on screen. */
const wideOnly = "hidden sm:table-cell";

export default function HerdBoard() {
  const [data, setData] = useState<HerdData | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The form that is open: a new count, new milk, a new price, or the id of the milk record being edited. */
  const [form, setForm] = useState<string | null>(null);
  const [range, setRange] = useState(30);
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(() => send<HerdData>("/api/herd", "GET").then(setData), []);
  useEffect(() => {
    load().catch((e: Error) => setError(e.message));
  }, [load]);

  if (!data) return <p className={`mx-auto max-w-6xl px-6 py-6 ${error ? "text-red-800" : "text-stone-600"}`}>{error ?? "Loading your herd…"}</p>;

  const { counts, milk, rates } = data;
  const today = localDate(new Date());
  const close = () => setForm(null);
  const saved = async () => {
    await load();
    close();
  };
  const remove = async (what: string, url: string) => {
    if (!window.confirm(`Delete ${what}?`)) return;
    setError(null);
    try {
      await send(url, "DELETE");
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const removeCount = (c: HerdCount) => remove(`the herd count from ${shortDate(c.countedOn)}`, `/api/herd/counts/${c.id}`);
  const removeRate = (r: DairyRate) => remove(`the milk price and feed cost from ${shortDate(r.startsOn)}`, `/api/herd/rates/${r.id}`);
  const removeMilk = (r: MilkRecord) => remove(`the milk recorded on ${shortDate(r.recordedOn)}`, `/api/herd/milk/${r.id}`);

  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-forest">Herd and milk</h1>
        <p className="text-stone-600">How many cows you have and how much milk they give.</p>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <section className={card} aria-labelledby="herd-heading">
          <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
            <h2 id="herd-heading" className="text-lg font-semibold">
              Herd
            </h2>
            {form !== "count" && (
              <button type="button" className={primaryButton} onClick={() => setForm("count")}>
                {counts.length ? "Update count" : "Add count"}
              </button>
            )}
          </div>
          {form === "count" ? (
            <HerdCountForm latest={counts[0]} today={today} onSaved={saved} onCancel={close} />
          ) : counts.length ? (
            <HerdFigures count={counts[0]} />
          ) : (
            <p className="text-sm text-stone-600">Add how many cows, heifers and calves you have today.</p>
          )}
          {counts.length > 0 && (
            <details className="mt-3 border-t border-stone-200 text-sm">
              <summary className="min-h-11 cursor-pointer content-center font-semibold">Past counts ({counts.length})</summary>
              <ul className="divide-y divide-stone-200">
                {counts.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-1">
                    <span>
                      <span className="font-semibold">{shortDate(c.countedOn)}</span>: {whole(herdTotal(c))} in all
                      <span className="block text-stone-600">{HERD_GROUPS.map((g) => `${whole(c[g.key])} ${g.label.toLowerCase()}`).join(", ")}</span>
                    </span>
                    <button type="button" onClick={() => removeCount(c)} aria-label={`Delete count from ${shortDate(c.countedOn)}`} className={`${rowButton} text-stone-500 hover:text-red-800`}>
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>

        <section className={`${card} min-w-0 lg:col-span-2`} aria-labelledby="milk-heading">
          <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
            <h2 id="milk-heading" className="text-lg font-semibold">
              Milk production
            </h2>
            {form !== "milk" && (
              <button type="button" className={primaryButton} onClick={() => setForm("milk")}>
                Add milk
              </button>
            )}
          </div>
          {form === "milk" && (
            <div className="mb-5 border-b border-stone-200 pb-5">
              <MilkForm cows={counts[0]?.milking || milk[0]?.cowsMilked} days={milk[0]?.days} today={today} onSaved={saved} onCancel={close} />
            </div>
          )}
          {milk.length === 0 ? (
            form !== "milk" && <p className="text-sm text-stone-600">Add the pounds from each day or each milk pickup to see your average per cow.</p>
          ) : (
            <>
              <MilkFigures milk={milk} />
              <div className="mt-5 mb-3 flex gap-2" role="group" aria-label="Time shown">
                {RANGES.map((r) => (
                  <button
                    key={r.days}
                    type="button"
                    aria-pressed={range === r.days}
                    onClick={() => setRange(r.days)}
                    className={`min-h-11 rounded-lg border px-3 text-sm font-semibold ${
                      range === r.days ? "border-green-800 bg-green-50 text-green-900" : "border-stone-300 text-stone-700 hover:bg-stone-50"
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <MilkChart records={milk} end={milk[0].recordedOn} days={range} />
            </>
          )}
        </section>
      </div>

      {milk.length > 0 && (
        <>
          <section className={card} aria-labelledby="income-heading">
            <div className="mb-3 flex min-h-11 items-center justify-between gap-3">
              <h2 id="income-heading" className="text-lg font-semibold">
                Milk income less feed
              </h2>
              {form !== "rate" && (
                <button type="button" className={primaryButton} onClick={() => setForm("rate")}>
                  {rates.length ? "Update prices" : "Add prices"}
                </button>
              )}
            </div>
            {form === "rate" && (
              <div className="mb-5 border-b border-stone-200 pb-5">
                <RateForm latest={rates[0]} firstMilk={firstDay(milk[milk.length - 1])} today={today} onSaved={saved} onCancel={close} />
              </div>
            )}
            <MarginFigures milk={milk} rates={rates} />
            {rates.length > 0 && (
              <details className="mt-3 border-t border-stone-200 text-sm">
                <summary className="min-h-11 cursor-pointer content-center font-semibold">Prices used ({rates.length})</summary>
                <ul className="divide-y divide-stone-200">
                  {rates.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 py-1">
                      <span>
                        <span className="font-semibold">From {shortDate(r.startsOn)}</span>: milk {usd(r.milkPrice, 2)} per 100 lb, feed {usd(r.feedCost, 2)} per cow per day
                      </span>
                      <button type="button" onClick={() => removeRate(r)} aria-label={`Delete prices from ${shortDate(r.startsOn)}`} className={`${rowButton} text-stone-500 hover:text-red-800`}>
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <section className={card} aria-labelledby="quality-heading">
            <h2 id="quality-heading" className="mb-3 text-lg font-semibold">
              Latest milk test
            </h2>
            <QualityFigures milk={milk} />
          </section>

          <section className={card} aria-labelledby="records-heading">
            <h2 id="records-heading" className="mb-2 text-lg font-semibold">
              Milk records
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm sm:min-w-[42rem]">
                <thead>
                  <tr className="border-b border-stone-200 text-xs text-stone-600">
                    <th scope="col" className={th}>Date</th>
                    <th scope="col" className={th}>Pounds</th>
                    <th scope="col" className={`${th} ${wideOnly}`}>Cows</th>
                    <th scope="col" className={th}>Lb per cow per day</th>
                    <th scope="col" className={`${th} ${wideOnly}`}>Butterfat</th>
                    <th scope="col" className={`${th} ${wideOnly}`}>Protein</th>
                    <th scope="col" className={`${th} ${wideOnly}`}>Cell count</th>
                    <td />
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(showAll ? milk : milk.slice(0, FIRST_ROWS)).map((r) =>
                    form === r.id ? (
                      <tr key={r.id}>
                        <td colSpan={8} className="py-4">
                          <div className="max-w-2xl">
                            <MilkForm record={r} today={today} onSaved={saved} onCancel={close} />
                          </div>
                        </td>
                      </tr>
                    ) : (
                      <tr key={r.id}>
                        <th scope="row" className="pr-2 text-left font-semibold whitespace-nowrap">
                          {shortDate(r.recordedOn)}
                          {r.days > 1 && <span className="block font-normal text-stone-600 sm:inline"> ({r.days} days)</span>}
                        </th>
                        <td className={td}>{whole(r.pounds)}</td>
                        <td className={`${td} ${wideOnly}`}>{whole(r.cowsMilked)}</td>
                        <td className={td}>{perCow(r).toFixed(1)}</td>
                        <td className={`${td} ${wideOnly}`}>{r.fatPct === null ? "—" : `${r.fatPct.toFixed(2)}%`}</td>
                        <td className={`${td} ${wideOnly}`}>{r.proteinPct === null ? "—" : `${r.proteinPct.toFixed(2)}%`}</td>
                        <td className={`${td} ${wideOnly}`}>{r.scc === null ? "—" : whole(r.scc * 1000)}</td>
                        <td className="text-right whitespace-nowrap">
                          <button type="button" onClick={() => setForm(r.id)} aria-label={`Edit milk from ${shortDate(r.recordedOn)}`} className={`${rowButton} text-stone-700`}>
                            Edit
                          </button>
                          <button type="button" onClick={() => removeMilk(r)} aria-label={`Delete milk from ${shortDate(r.recordedOn)}`} className={`${rowButton} text-stone-500 hover:text-red-800`}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
            {!showAll && milk.length > FIRST_ROWS && (
              <button type="button" onClick={() => setShowAll(true)} className="mt-2 min-h-11 text-sm font-semibold text-green-900 underline">
                Show all {milk.length} records
              </button>
            )}
          </section>
        </>
      )}
    </main>
  );
}
