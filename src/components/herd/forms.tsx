"use client";

import { useState } from "react";
import { HERD_GROUPS, MAX_PICKUP_DAYS, perCow, type DairyRate, type HerdCount, type MilkRecord } from "@/lib/herd";
import { inputClass, labelClass, primaryButton, send } from "../records/format";

/** Runs a save, then `onSaved`. Keeps the form open with the reason when it fails. */
function useSave(onSaved: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent, request: () => Promise<void>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await request();
      await onSaved();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return { busy, error, save };
}

function Buttons({ busy, error, onCancel }: { busy: boolean; error: string | null; onCancel: () => void }) {
  return (
    <>
      {error && (
        <p role="alert" className="col-span-full text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="col-span-full flex gap-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 px-4">
          Cancel
        </button>
      </div>
    </>
  );
}

/** Starts from the latest count, since most days only one or two groups change. */
export function HerdCountForm({ latest, today, onSaved, onCancel }: { latest?: HerdCount; today: string; onSaved: () => Promise<void>; onCancel: () => void }) {
  const [form, setForm] = useState<Record<string, string>>({
    countedOn: today,
    ...Object.fromEntries(HERD_GROUPS.map((g) => [g.key, latest ? String(latest[g.key]) : ""])),
  });
  const { busy, error, save } = useSave(onSaved);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form onSubmit={(e) => save(e, () => send("/api/herd/counts", "POST", form))} aria-label="Herd count" className="grid grid-cols-2 gap-4">
      {HERD_GROUPS.map((g, i) => (
        <label key={g.key} className={labelClass}>
          {g.label}
          <input type="number" inputMode="numeric" min={0} step={1} value={form[g.key]} onChange={set(g.key)} className={inputClass} placeholder="0" autoFocus={i === 0} />
        </label>
      ))}
      <label className={`${labelClass} col-span-full`}>
        Counted on
        <input type="date" value={form.countedOn} max={today} onChange={set("countedOn")} className={inputClass} required />
      </label>
      <Buttons busy={busy} error={error} onCancel={onCancel} />
    </form>
  );
}

/** Adds a milk record, or edits one when `record` is given. New ones start with the usual cows and pickup days. */
export function MilkForm({
  record,
  cows,
  days,
  today,
  onSaved,
  onCancel,
}: {
  record?: MilkRecord;
  cows?: number;
  days?: number;
  today: string;
  onSaved: () => Promise<void>;
  onCancel: () => void;
}) {
  const text = (v: number | null | undefined) => (v == null ? "" : String(v));
  const [form, setForm] = useState({
    recordedOn: record?.recordedOn ?? today,
    days: text(record?.days ?? days ?? 1),
    pounds: text(record?.pounds),
    cowsMilked: text(record?.cowsMilked ?? (cows || null)),
    fatPct: text(record?.fatPct),
    proteinPct: text(record?.proteinPct),
    scc: text(record?.scc),
  });
  const { busy, error, save } = useSave(onSaved);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const each = perCow({ pounds: Number(form.pounds), days: Number(form.days), cowsMilked: Number(form.cowsMilked) });
  const url = record ? `/api/herd/milk/${record.id}` : "/api/herd/milk";

  return (
    <form
      onSubmit={(e) => save(e, () => send(url, record ? "PUT" : "POST", form))}
      aria-label={record ? "Edit milk record" : "New milk record"}
      className="grid grid-cols-2 gap-4 sm:grid-cols-3"
    >
      <label className={labelClass}>
        Pounds of milk
        <input type="number" inputMode="numeric" min={1} step={1} value={form.pounds} onChange={set("pounds")} className={inputClass} required autoFocus />
      </label>
      <label className={labelClass}>
        Cows milked
        <input type="number" inputMode="numeric" min={1} step={1} value={form.cowsMilked} onChange={set("cowsMilked")} className={inputClass} required />
      </label>
      <label className={labelClass}>
        Milk from
        <select value={form.days} onChange={set("days")} className={inputClass}>
          {Array.from({ length: MAX_PICKUP_DAYS }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n === 1 ? "1 day" : `${n} days`}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        {form.days === "1" ? "Date" : "Last day"}
        <input type="date" value={form.recordedOn} max={today} onChange={set("recordedOn")} className={inputClass} required />
      </label>
      <p className="col-span-full text-sm text-stone-600" aria-live="polite">
        {Number.isFinite(each) && each > 0 ? `That is ${each.toFixed(1)} lb per cow per day.` : "If the milk truck comes every other day, choose 2 days."}
      </p>
      <fieldset className="col-span-full grid grid-cols-2 gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm text-stone-600">From the milk test, if you have it</legend>
        <label className={labelClass}>
          Butterfat %
          <input type="number" inputMode="decimal" min={1} max={10} step={0.01} value={form.fatPct} onChange={set("fatPct")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Protein %
          <input type="number" inputMode="decimal" min={1} max={10} step={0.01} value={form.proteinPct} onChange={set("proteinPct")} className={inputClass} />
        </label>
        <label className={labelClass}>
          Cell count (thousands)
          <input type="number" inputMode="numeric" min={1} step={1} value={form.scc} onChange={set("scc")} className={inputClass} />
        </label>
      </fieldset>
      <Buttons busy={busy} error={error} onCancel={onCancel} />
    </form>
  );
}

/** Milk price and feed cost from a day on. Starts from the latest ones. */
export function RateForm({ latest, firstMilk, today, onSaved, onCancel }: { latest?: DairyRate; firstMilk?: string; today: string; onSaved: () => Promise<void>; onCancel: () => void }) {
  const [form, setForm] = useState({
    milkPrice: latest ? latest.milkPrice.toFixed(2) : "",
    feedCost: latest ? latest.feedCost.toFixed(2) : "",
    // The first price covers the milk already recorded; later ones start today.
    startsOn: latest ? today : (firstMilk ?? today),
  });
  const { busy, error, save } = useSave(onSaved);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <form onSubmit={(e) => save(e, () => send("/api/herd/rates", "POST", form))} aria-label="Milk price and feed cost" className="grid max-w-2xl gap-4 sm:grid-cols-3">
      <label className={labelClass}>
        Milk price ($ per 100 lb)
        <input type="number" inputMode="decimal" min={0.01} max={200} step={0.01} value={form.milkPrice} onChange={set("milkPrice")} className={inputClass} required autoFocus />
      </label>
      <label className={labelClass}>
        Feed ($ per cow per day)
        <input type="number" inputMode="decimal" min={0.01} max={200} step={0.01} value={form.feedCost} onChange={set("feedCost")} className={inputClass} required />
      </label>
      <label className={labelClass}>
        Starting
        <input type="date" value={form.startsOn} max={today} onChange={set("startsOn")} className={inputClass} required />
      </label>
      <p className="col-span-full text-sm text-stone-600">
        Use the price your milk check pays after deductions. For feed, count milking cows only: a month&apos;s feed cost, divided by the days and by the cows. Both stay in
        use until the next ones you add.
      </p>
      <Buttons busy={busy} error={error} onCancel={onCancel} />
    </form>
  );
}
