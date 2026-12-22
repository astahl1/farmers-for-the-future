import { z } from "zod";

export const HERD_GROUPS = [
  { key: "milking", label: "Milking cows" },
  { key: "dry", label: "Dry cows" },
  { key: "heifers", label: "Heifers" },
  { key: "calves", label: "Calves" },
] as const;

export type HerdGroup = (typeof HERD_GROUPS)[number]["key"];

/** Most days one bulk tank pickup can cover. */
export const MAX_PICKUP_DAYS = 7;

/** The federal Grade A limit for cow's milk is 750,000 cells per mL. Counts here are in thousands. */
export const SCC_LIMIT = 750;

const DAY = 86_400_000;

/** The date `days` after `date` (before, when negative), both as YYYY-MM-DD. */
export const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

// The server runs on UTC, so a farm's "today" can differ from the server's by a day.
const pastDate = z.iso
  .date("Enter the date.")
  .refine((d) => d >= "2000-01-01" && d <= addDays(new Date().toISOString().slice(0, 10), 1), "The date can't be in the future.");

const blankToNull = (v: unknown) => (v === undefined || (typeof v === "string" && v.trim() === "") ? null : v);

const animals = z.preprocess(
  (v) => blankToNull(v) ?? 0,
  z.coerce.number("Enter whole numbers of animals.").int("Enter whole numbers of animals.").min(0, "Animals can't be less than 0.").max(100_000),
);

export const herdCountSave = z.object({ countedOn: pastDate, milking: animals, dry: animals, heifers: animals, calves: animals });

const percent = (what: string) =>
  z.preprocess(blankToNull, z.coerce.number().min(1, `${what} should be between 1 and 10 percent.`).max(10, `${what} should be between 1 and 10 percent.`).nullable());

// Coercion alone would read a blank as 0; NaN gets the message instead.
const needed = (message: string, max: number) =>
  z.preprocess((v) => blankToNull(v) ?? NaN, z.coerce.number(message).int(message).min(1, message).max(max, message));

export const milkSave = z.object({
  recordedOn: pastDate,
  days: needed(`A pickup can cover 1 to ${MAX_PICKUP_DAYS} days.`, MAX_PICKUP_DAYS),
  pounds: needed("Enter the pounds of milk as a whole number.", 10_000_000),
  cowsMilked: needed("Enter how many cows were milked.", 100_000),
  fatPct: percent("Butterfat"),
  proteinPct: percent("Protein"),
  scc: z.preprocess(
    blankToNull,
    z.coerce
      .number()
      .positive("Somatic cell count must be more than 0.")
      // 180 and 180,000 mean the same thing; no real count is 10 million or more.
      .transform((n) => Math.round(n >= 10_000 ? n / 1000 : n))
      .pipe(z.number().min(1, "Check the somatic cell count.").max(9_999, "Check the somatic cell count."))
      .nullable(),
  ),
});

const dollars = (message: string) =>
  z.preprocess((v) => blankToNull(v) ?? NaN, z.coerce.number(message).min(0.01, message).max(200, message).transform((n) => Math.round(n * 100) / 100));

export const dairyRateSave = z.object({
  startsOn: pastDate,
  milkPrice: dollars("Enter the milk price in dollars per 100 pounds."),
  feedCost: dollars("Enter the feed cost in dollars per milking cow per day."),
});

export type DairyRate = z.infer<typeof dairyRateSave> & { id: string };
export type HerdCount = z.infer<typeof herdCountSave> & { id: string };
export type MilkRecord = z.infer<typeof milkSave> & { id: string };

/** Every list is newest first. */
export interface HerdData {
  counts: HerdCount[];
  milk: MilkRecord[];
  rates: DairyRate[];
}

export const herdTotal = (c: Record<HerdGroup, number>) => HERD_GROUPS.reduce((sum, g) => sum + c[g.key], 0);

type Span = Pick<MilkRecord, "recordedOn" | "days">;

/** The first day a record's milk is from. */
export const firstDay = (r: Span) => addDays(r.recordedOn, 1 - r.days);

export const overlaps = (a: Span, b: Span) => firstDay(a) <= b.recordedOn && firstDay(b) <= a.recordedOn;

export const perCow = (r: Pick<MilkRecord, "pounds" | "days" | "cowsMilked">) => r.pounds / r.days / r.cowsMilked;

export interface MilkDay {
  date: string;
  /** Null when nothing was recorded for the day. */
  pounds: number | null;
  cows: number | null;
}

/** The `length` days ending on `end`, with a pickup's milk spread evenly over the days it covers. */
export function milkByDay(records: MilkRecord[], end: string, length: number): MilkDay[] {
  const days: MilkDay[] = Array.from({ length }, (_, i) => ({ date: addDays(end, i + 1 - length), pounds: null, cows: null }));
  for (const r of records) {
    const last = length - 1 - daysBetween(r.recordedOn, end);
    for (let i = Math.max(0, last - r.days + 1); i <= Math.min(last, length - 1); i++) {
      days[i] = { ...days[i], pounds: r.pounds / r.days, cows: r.cowsMilked };
    }
  }
  return days;
}

export interface MilkAverage {
  poundsPerDay: number;
  poundsPerCow: number;
  /** Days with milk recorded; days without don't pull the average down. */
  daysRecorded: number;
}

export function averageMilk(days: MilkDay[]): MilkAverage | null {
  const recorded = days.filter((d) => d.pounds !== null);
  if (recorded.length === 0) return null;
  const pounds = recorded.reduce((sum, d) => sum + d.pounds!, 0);
  return {
    poundsPerDay: pounds / recorded.length,
    poundsPerCow: pounds / recorded.reduce((sum, d) => sum + d.cows!, 0),
    daysRecorded: recorded.length,
  };
}

/** The 7 days up to the newest record, next to the 7 before them. */
export function weekOfMilk(records: MilkRecord[]) {
  if (records.length === 0) return null;
  const end = records.reduce((max, r) => (r.recordedOn > max ? r.recordedOn : max), "");
  const days = milkByDay(records, end, 14);
  return { end, now: averageMilk(days.slice(7))!, before: averageMilk(days.slice(0, 7)) };
}

export interface FeedMargin {
  /** Dollars per milking cow per day. */
  milkPerCow: number;
  feedPerCow: number;
  marginPerCow: number;
  /** Dollars for the whole milking herd, over all the days counted. */
  total: number;
  /** Days with both milk and a price. */
  daysCounted: number;
}

/**
 * Milk income less feed for the milking cows. Each day uses the price and feed
 * cost in force that day; days before the first ones are left out. `rates` is
 * newest first.
 */
export function feedMargin(days: MilkDay[], rates: DairyRate[]): FeedMargin | null {
  let [income, feed, cowDays, daysCounted] = [0, 0, 0, 0];
  for (const d of days) {
    const rate = rates.find((r) => r.startsOn <= d.date);
    if (d.pounds === null || !rate) continue;
    income += (d.pounds / 100) * rate.milkPrice;
    feed += d.cows! * rate.feedCost;
    cowDays += d.cows!;
    daysCounted++;
  }
  if (daysCounted === 0) return null;
  return { milkPerCow: income / cowDays, feedPerCow: feed / cowDays, marginPerCow: (income - feed) / cowDays, total: income - feed, daysCounted };
}

/** The margin for the 7 and the 30 days up to the newest milk record, and for the 7 days before the latest 7. */
export function recentMargins(records: MilkRecord[], rates: DairyRate[]) {
  if (records.length === 0) return null;
  const end = records.reduce((max, r) => (r.recordedOn > max ? r.recordedOn : max), "");
  const days = milkByDay(records, end, 30);
  const [week, before, month] = [days.slice(23), days.slice(16, 23), days].map((d) => feedMargin(d, rates));
  return week && month ? { end, week, before, month } : null;
}

/** The newest test result of each kind; a milk test doesn't always come back with every number. */
export function latestQuality(records: MilkRecord[]) {
  const newest = [...records].sort((a, b) => b.recordedOn.localeCompare(a.recordedOn));
  const latest = (key: "fatPct" | "proteinPct" | "scc") => {
    const r = newest.find((x) => x[key] !== null);
    return r ? { value: r[key]!, on: r.recordedOn } : null;
  };
  return { fat: latest("fatPct"), protein: latest("proteinPct"), scc: latest("scc") };
}

export const shortDate = (date: string) =>
  new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

export const whole = (n: number) => Math.round(n).toLocaleString("en-US");
