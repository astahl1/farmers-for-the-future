import { usd } from "../records/format";
import { HERD_GROUPS, herdTotal, latestQuality, recentMargins, SCC_LIMIT, shortDate, weekOfMilk, whole, type DairyRate, type HerdCount, type MilkRecord } from "@/lib/herd";

const Figure = ({ label, value, unit, children }: { label: string; value: string; unit?: string; children?: React.ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-sm text-stone-600">{label}</dt>
    <dd>
      <span className="text-2xl font-bold">{value}</span>
      {unit && <span className="text-sm text-stone-600"> {unit}</span>}
      {children && <span className="block text-sm text-stone-600">{children}</span>}
    </dd>
  </div>
);

/** The current herd: every animal, then each group. */
export function HerdFigures({ count }: { count: HerdCount }) {
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Figure label="Whole herd" value={whole(herdTotal(count))} />
        {HERD_GROUPS.map((g) => (
          <Figure key={g.key} label={g.label} value={whole(count[g.key])} />
        ))}
      </dl>
      <p className="mt-3 text-sm text-stone-600">Counted {shortDate(count.countedOn)}</p>
    </>
  );
}

/** Milk income less feed. It is not full profit, and says so. */
export function MarginFigures({ milk, rates }: { milk: MilkRecord[]; rates: DairyRate[] }) {
  const m = recentMargins(milk, rates);
  if (!m) {
    return (
      <p className="text-sm text-stone-600">
        {rates.length === 0
          ? "Add your milk price and feed cost to see what each cow earns over her feed."
          : `Your first price starts ${shortDate(rates[rates.length - 1].startsOn)}, after your latest milk record. Add milk from then on, or an earlier price.`}
      </p>
    );
  }
  const { week, before, month } = m;
  const diff = before && Math.round((week.marginPerCow - before.marginPerCow) * 100) / 100;
  return (
    <>
      <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Figure label="Per cow per day" value={dollars(week.marginPerCow)}>
          {usd(week.milkPerCow, 2)} of milk less {usd(week.feedPerCow, 2)} of feed
          {diff !== null && <span className="block">{diff === 0 ? "Same as the 7 days before" : `${diff > 0 ? "Up" : "Down"} ${usd(Math.abs(diff), 2)} on the 7 days before`}</span>}
        </Figure>
        <Figure label="All milking cows, latest 30 days" value={dollars(month.total, 0)}>
          {month.daysCounted < 30 && `From ${month.daysCounted} ${month.daysCounted === 1 ? "day" : "days"} with milk and a price`}
        </Figure>
      </dl>
      <p className="mt-3 text-sm text-stone-600">
        Per cow is the average for the 7 days to {shortDate(m.end)}. This isn&apos;t full profit: labor, vet, loans and feed for dry cows, heifers and calves aren&apos;t
        taken off.
      </p>
    </>
  );
}

/** Dollars with a minus sign for a loss. */
const dollars = (n: number, digits = 2) => `${Number(n.toFixed(digits)) < 0 ? "−" : ""}${usd(Math.abs(n), digits)}`;

/** "Up 3% on the 7 days before", judged on the rounded number people see. */
function change(now: number, before: number | undefined) {
  if (!before) return null;
  const pct = Math.round((now / before - 1) * 100);
  return pct === 0 ? "Same as the 7 days before" : `${pct > 0 ? "Up" : "Down"} ${Math.abs(pct)}% on the 7 days before`;
}

/** Average milk over the latest 7 days. */
export function MilkFigures({ milk }: { milk: MilkRecord[] }) {
  const week = weekOfMilk(milk);
  if (!week) return null;
  return (
    <>
      <dl className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
        <Figure label="Milk per day" value={whole(week.now.poundsPerDay)} unit="lb">
          {change(week.now.poundsPerDay, week.before?.poundsPerDay)}
        </Figure>
        <Figure label="Milk per cow per day" value={week.now.poundsPerCow.toFixed(1)} unit="lb">
          {change(week.now.poundsPerCow, week.before?.poundsPerCow)}
        </Figure>
      </dl>
      <p className="mt-3 text-sm text-stone-600">
        Average for the 7 days to {shortDate(week.end)}
        {week.now.daysRecorded < 7 && `, from ${week.now.daysRecorded} ${week.now.daysRecorded === 1 ? "day" : "days"} with milk recorded`}
      </p>
    </>
  );
}

/** The newest butterfat, protein and somatic cell count. */
export function QualityFigures({ milk }: { milk: MilkRecord[] }) {
  const { fat, protein, scc } = latestQuality(milk);
  if (!fat && !protein && !scc) {
    return <p className="text-sm text-stone-600">Add butterfat, protein or somatic cell count to a milk record to see them here.</p>;
  }
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        {fat && <Figure label="Butterfat" value={`${fat.value.toFixed(2)}%`}>{shortDate(fat.on)}</Figure>}
        {protein && <Figure label="Protein" value={`${protein.value.toFixed(2)}%`}>{shortDate(protein.on)}</Figure>}
        {scc && <Figure label="Somatic cell count" value={whole(scc.value * 1000)}>{shortDate(scc.on)}</Figure>}
      </dl>
      {scc && scc.value > SCC_LIMIT && (
        <p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          Over the {whole(SCC_LIMIT * 1000)} per mL limit for Grade A milk.
        </p>
      )}
    </>
  );
}
