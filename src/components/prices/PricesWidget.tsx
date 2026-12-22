"use client";

import type { FarmSummary } from "@/lib/farmSummary";
import { shortDate } from "@/lib/herd";
import { breakEvenFor, isOld, PRICED_CROPS, SOURCES, type BreakEven, type CropPrices, type FailedReport, type FailReason, type PriceUnit, type Quote } from "@/lib/prices/prices";
import { usd } from "../records/format";
import { useGet } from "../useGet";

const digits = (unit: PriceUnit) => (unit === "ton" ? 0 : 2);
const sourceOf = (q: Quote) => SOURCES.find((s) => s.id === q.sourceId)!;

/** Dashboard widget: what buyers pay for each crop, next to what the farm needs to break even. */
export default function PricesWidget() {
  const { data, error } = useGet<CropPrices>("/api/prices");
  const farm = useGet<{ summary: FarmSummary }>("/api/farm/summary").data?.summary;
  if (!data) return <p className={`text-sm ${error ? "text-red-800" : "text-stone-600"}`}>{error ?? "Loading prices…"}</p>;
  if (!data.configured) return <p className="text-sm text-stone-600">Crop prices aren&apos;t connected yet. They will show here once the site has its USDA key.</p>;
  const crops = PRICED_CROPS.map((crop) => ({ crop, quotes: data.quotes.filter((q) => q.crop === crop.id) })).filter((c) => c.quotes.length > 0);
  return (
    <>
      {data.demo && <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Sample prices, not real ones.</p>}
      {(["key", "unavailable", "unreadable"] as const).map((reason) => (
        <Failed key={reason} reason={reason} reports={data.failed.filter((f) => f.reason === reason)} />
      ))}
      {crops.length === 0 && data.failed.length === 0 && <p className="text-sm text-stone-600">USDA has no recent prices for these crops.</p>}
      <ul className="divide-y divide-stone-200">
        {crops.map(({ crop, quotes }) => {
          const even = farm ? breakEvenFor(crop, farm) : null;
          return (
            <li key={crop.id} className="grid gap-x-6 gap-y-2 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
              <div>
                <h3 className="font-semibold">{crop.label}</h3>
                {even && farm && <YourBreakEven even={even} year={farm.year} unit={crop.unit} />}
              </div>
              <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {quotes.map((q) => (
                  <Price key={q.sourceId} quote={q} unit={crop.unit} today={data.today} even={even} />
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-sm text-stone-600">
        Grain is what country elevators bid for delivery now. These are the reports nearest to New York; your buyer&apos;s price will differ. From USDA Market
        News:{" "}
        {SOURCES.map((s, i) => (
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
    </>
  );
}

const WHY: Record<FailReason, string> = {
  key: "USDA didn't accept this site's key. Check that it is the My Market News key, copied in full.",
  unavailable: "USDA's price service isn't answering right now. Try again in a few minutes.",
  unreadable: "USDA answered, but the app couldn't read the prices. This needs a fix on our side.",
};

function Failed({ reason, reports }: { reason: FailReason; reports: FailedReport[] }) {
  if (reports.length === 0) return null;
  const name = (id: number) => SOURCES.find((s) => s.id === id)!.report;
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
      You break even at <span className="font-semibold text-stone-900">{usd(even.price, 2)}</span>/{unit} across {even.fields} field{even.fields > 1 && "s"} in {year}
      {even.leftOut > 0 && ` (${even.leftOut} more without a yield or costs)`}
    </p>
  );
}

function Price({ quote: q, unit, today, even }: { quote: Quote; unit: PriceUnit; today: string; even: BreakEven | null }) {
  const source = sourceOf(q);
  const old = isOld(q, source, today);
  const d = digits(unit);
  const gap = even && Math.round((q.average - even.price) * 100) / 100;
  return (
    <li className="min-w-0 text-sm text-stone-600">
      <span className="block">{source.place}</span>
      <span className={`text-xl font-bold ${old ? "text-stone-600" : "text-stone-900"}`}>{usd(q.average, d)}</span>/{unit}
      {q.change != null && (
        <span className="ml-2 whitespace-nowrap">
          {q.change === 0 ? "No change" : `${q.change > 0 ? "Up" : "Down"} ${usd(Math.abs(q.change), d)}`}
        </span>
      )}
      <span className="block">
        {q.low !== q.high && `${usd(q.low, d)} to ${usd(q.high, d)}, `}
        {shortDate(q.date)}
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
