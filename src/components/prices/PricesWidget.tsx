"use client";

import { useState } from "react";
import type { FarmSummary } from "@/lib/farmSummary";
import { shortDate } from "@/lib/herd";
import {
  breakEvenFor,
  COMMODITIES,
  GROUPS,
  isOld,
  SOURCES,
  UNIT_NAMES,
  type BreakEven,
  type Commodity,
  type CommodityId,
  type FailedReport,
  type FailReason,
  type PricesData,
  type PriceUnit,
  type Quote,
} from "@/lib/prices/prices";
import { Icon } from "../icons";
import { primaryButton, send, usd } from "../records/format";
import { useGet } from "../useGet";
import { COMMODITY_ICONS } from "./icons";

const digits = (unit: PriceUnit) => (unit === "ton" || unit === "head" ? 0 : 2);
const sourceOf = (id: number) => SOURCES.find((s) => s.id === id)!;
const plainButton = "min-h-11 rounded-lg border border-stone-300 bg-white px-4 font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-40";

/** Dashboard widget: the commodity prices this person picked, with the farm's break-even beside its crops. */
export default function PricesWidget() {
  const { data, error } = useGet<PricesData>("/api/prices");
  const farm = useGet<{ summary: FarmSummary }>("/api/farm/summary").data?.summary;
  /** What was picked since the page loaded; until then, what came with the prices. */
  const [picked, setPicked] = useState<CommodityId[] | null>(null);
  const [picking, setPicking] = useState(false);
  if (!data) return <p className={`text-sm ${error ? "text-red-800" : "text-stone-600"}`}>{error ?? "Loading prices…"}</p>;
  if (!data.configured) return <p className="text-sm text-stone-600">Commodity prices aren&apos;t connected yet. They will show here once the site has its USDA key.</p>;

  const chosen = picked ?? data.chosen;
  const shown = COMMODITIES.filter((c) => chosen.includes(c.id));
  const sources = SOURCES.filter((s) => shown.some((c) => c.kind === s.kind));
  const failed = data.failed.filter((f) => sources.some((s) => s.id === f.id));
  return (
    <>
      {data.demo && <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Sample prices, not real ones.</p>}
      {picking ? (
        <Picker
          chosen={chosen}
          onSaved={(ids) => {
            setPicked(ids);
            setPicking(false);
          }}
          onCancel={() => setPicking(false)}
        />
      ) : (
        <button type="button" className={`${plainButton} mb-3 text-sm`} onClick={() => setPicking(true)}>
          Choose commodities ({shown.length} of {COMMODITIES.length})
        </button>
      )}
      {(["key", "unavailable", "unreadable"] as const).map((reason) => (
        <Failed key={reason} reason={reason} reports={failed.filter((f) => f.reason === reason)} />
      ))}
      {shown.length === 0 && <p className="text-sm text-stone-600">Nothing is picked. Use “Choose commodities” to add some.</p>}
      {GROUPS.map((group) => {
        const items = shown.filter((c) => c.group === group.id);
        if (items.length === 0) return null;
        return (
          <section key={group.id} className="mb-4" aria-labelledby={`prices-${group.id}`}>
            <h3 id={`prices-${group.id}`} className="border-b border-stone-300 pb-1 text-sm font-semibold text-stone-600">
              {group.label}
            </h3>
            <ul className="grid gap-x-8 md:grid-cols-2">
              {items.map((c) => (
                <Prices
                  key={c.id}
                  commodity={c}
                  quotes={data.quotes.filter((q) => q.commodity === c.id)}
                  failed={failed.some((f) => sourceOf(f.id).kind === c.kind)}
                  today={data.today}
                  farm={farm}
                />
              ))}
            </ul>
          </section>
        );
      })}
      {sources.length > 0 && (
        <p className="text-sm text-stone-600">
          These are the USDA reports nearest to New York, so prices near you will differ. {shown.some((c) => c.group === "costs") && "Follow fertilizer and diesel for the trend, not as a quote. "}From USDA Market News:{" "}
          {sources.map((s, i) => (
            <span key={s.id}>
              {i > 0 && ", "}
              <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold text-green-900 underline">
                {s.report}
              </a>{" "}
              ({s.frequency})
            </span>
          ))}
          .
        </p>
      )}
    </>
  );
}

function Picker({ chosen, onSaved, onCancel }: { chosen: CommodityId[]; onSaved: (ids: CommodityId[]) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(chosen);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await send("/api/prices", "PUT", { commodities: draft });
      onSaved(draft);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <div className="mb-4 rounded-lg border border-stone-300 bg-stone-50 p-4">
      <div className="grid gap-4 md:grid-cols-3">
        {GROUPS.map((group) => (
          <fieldset key={group.id} disabled={saving}>
            <legend className="text-sm font-semibold text-stone-600">{group.label}</legend>
            {COMMODITIES.filter((c) => c.group === group.id).map((c) => (
              <label key={c.id} className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 accent-green-800"
                  checked={draft.includes(c.id)}
                  onChange={(e) => setDraft(e.target.checked ? [...draft, c.id] : draft.filter((id) => id !== c.id))}
                />
                <Icon d={COMMODITY_ICONS[c.id]} className="h-6 w-6 text-green-900" strokeWidth={1.5} />
                {c.label}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className={primaryButton} disabled={saving} onClick={save}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" className={plainButton} disabled={saving} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function Prices(props: { commodity: Commodity & { id: CommodityId }; quotes: Quote[]; failed: boolean; today: string; farm: FarmSummary | undefined }) {
  const { commodity: c, quotes, failed, today, farm } = props;
  const even = farm ? breakEvenFor(c, farm) : null;
  return (
    <li className="border-b border-stone-200 py-3">
      <h4 className="flex items-center gap-2 font-semibold">
        <Icon d={COMMODITY_ICONS[c.id]} className="h-7 w-7 text-green-900" strokeWidth={1.5} />
        {c.label}
      </h4>
      {c.note && <p className="text-sm text-stone-600">{c.note}</p>}
      {even && farm && <YourBreakEven even={even} year={farm.year} unit={c.unit} />}
      {quotes.length === 0 ? (
        <p className="mt-1 text-sm text-stone-600">{failed ? "Not loaded." : "USDA has no recent price."}</p>
      ) : (
        <ul className={`mt-1 grid gap-x-6 gap-y-3 ${quotes.length > 1 ? "grid-cols-2" : ""}`}>
          {quotes.map((q) => (
            <Price key={q.sourceId} quote={q} unit={c.unit} today={today} even={even} />
          ))}
        </ul>
      )}
    </li>
  );
}

const WHY: Record<FailReason, string> = {
  key: "USDA didn't accept this site's key. Check that it is the My Market News key, copied in full.",
  unavailable: "USDA's price service isn't answering right now. Try again in a few minutes.",
  unreadable: "USDA answered, but the app couldn't read the prices. This needs a fix on our side.",
};

function Failed({ reason, reports }: { reason: FailReason; reports: FailedReport[] }) {
  if (reports.length === 0) return null;
  const name = (id: number) => sourceOf(id).report;
  return (
    <div className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
      <p className="font-semibold">{WHY[reason]}</p>
      <p>Not loaded: {reports.map((f) => `${name(f.id)} (${f.detail})`).join(", ")}.</p>
      {reports.map(
        (f) =>
          f.sample && (
            <details key={f.id} className="mt-1">
              <summary className="cursor-pointer">What USDA sent for {name(f.id)}</summary>
              <code className="block text-xs break-all">{f.sample}</code>
            </details>
          ),
      )}
    </div>
  );
}

function YourBreakEven({ even, year, unit }: { even: BreakEven; year: number; unit: PriceUnit }) {
  return (
    <p className="text-sm text-stone-600">
      You break even at <span className="font-semibold text-stone-900">{usd(even.price, 2)}</span>/{UNIT_NAMES[unit]} across {even.fields} field{even.fields > 1 && "s"} in {year}
      {even.leftOut > 0 && ` (${even.leftOut} more without a yield or costs)`}
    </p>
  );
}

const monthOf = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", year: "numeric" });

function Price({ quote: q, unit, today, even }: { quote: Quote; unit: PriceUnit; today: string; even: BreakEven | null }) {
  const source = sourceOf(q.sourceId);
  const old = isOld(q, source, today);
  const d = digits(unit);
  const gap = even && Math.round((q.average - even.price) * 100) / 100;
  return (
    <li className="min-w-0 text-sm text-stone-600">
      <span className="block">{source.place}</span>
      <span className="whitespace-nowrap">
        <span className={`text-xl font-bold ${old ? "text-stone-600" : "text-stone-900"}`}>{usd(q.average, d)}</span>/{UNIT_NAMES[unit]}
      </span>{" "}
      {q.change != null && (
        <span className="inline-block whitespace-nowrap">
          {q.change === 0 ? "No change" : `${q.change > 0 ? "Up" : "Down"} ${usd(Math.abs(q.change), d)}`}
        </span>
      )}
      <span className="block">
        {q.low !== q.high && `${usd(q.low, d)} to ${usd(q.high, d)}, `}
        {source.frequency === "monthly" ? monthOf(q.date) : shortDate(q.date)}
      </span>
      {old ? (
        <span className="block font-semibold text-amber-800">Old price. USDA hasn&apos;t posted a newer one.</span>
      ) : (
        gap != null && (
          <span className={`block font-semibold ${gap >= 0 ? "text-green-800" : "text-red-800"}`}>
            {gap === 0 ? "Right at your break-even" : `${usd(Math.abs(gap), 2)} ${gap > 0 ? "above" : "below"} your break-even`}
          </span>
        )
      )}
    </li>
  );
}
