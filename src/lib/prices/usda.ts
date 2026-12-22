import { z } from "zod";
import { newYorkToday } from "@/lib/grants/programs";
import { demoPrices } from "./demo";
import { SOURCES, type CommodityId, type FailedReport, type FailReason, type MarketPrices, type PriceSource, type Quote, type ReportKind } from "./prices";

/**
 * USDA's My Market News API. It needs a free key, sent as the user name with an
 * empty password. https://mymarketnews.ams.usda.gov/mymarketnews-api
 */
const API = "https://marsapi.ams.usda.gov/services/v1.2/reports";

/** USDA's older service, which needs no key. Milk prices are only here. */
const DATAMART = "https://mpr.datamart.ams.usda.gov/services/v1.1/reports";

/** Far enough back to find the report before the latest one. */
const LOOK_BACK_DAYS = { daily: 10, weekly: 28, "every two weeks": 45, monthly: 0 };

export class PriceError extends Error {
  constructor(
    readonly reason: FailReason,
    readonly detail: string,
    /** One of USDA's rows, when the prices in it weren't recognized. */
    readonly sample?: string,
  ) {
    super(detail);
  }
}

type Row = Record<string, unknown>;

/**
 * USDA spells the same column differently from report to report ("price Min",
 * "price_Min", "price_Unit", "price_unit"), so names are compared without
 * capitals, spaces or underscores.
 */
const plainNames = (row: Row): Row => Object.fromEntries(Object.entries(row).map(([k, v]) => [k.toLowerCase().replace(/[^a-z0-9]/g, ""), v]));

const text = (r: Row, name: string) => (r[name] == null ? "" : String(r[name]).trim());

/** The first of these columns with a number above zero; USDA leaves 0 where it has no average. */
function amount(r: Row, ...names: string[]): number | null {
  for (const name of names) {
    const n = Number(text(r, name).replace(/[$,]/g, ""));
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

/** The day a row is for, YYYY-MM-DD: the last one when the report covers a week, so it doesn't look a week old when it comes out. */
function dayOf(r: Row): string | null {
  for (const name of ["reportenddate", "reportdate", "reportbegindate"]) {
    const m = text(r, name).match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  }
  return null;
}

const section = z.object({ results: z.array(z.record(z.string(), z.unknown())) });
/** One section, or a list of them when all are asked for. */
const response = z.union([section.transform((s) => s.results), z.array(section).transform((all) => all.flatMap((s) => s.results))]);

interface Bid {
  commodity: CommodityId;
  date: string;
  average: number;
  low: number;
  high: number;
  weight: number;
}

type Priced = Omit<Bid, "date">;

const AVERAGE = ["averageprice", "avgprice", "wtdavgprice", "weightedavgprice", "wtdavg", "priceavg", "average"];

/** A row's price range and average, or null when it has no average. `per` turns USDA's unit into dollars. */
function priced(commodity: CommodityId, r: Row, weight: number | null = 1, per = 1): Priced | null {
  const average = amount(r, ...AVERAGE);
  if (average == null) return null;
  const low = amount(r, "pricemin", "avgpricemin", "pricelow", "lowprice") ?? average;
  const high = amount(r, "pricemax", "avgpricemax", "pricehigh", "highprice") ?? average;
  return { commodity, average: average / per, low: low / per, high: high / per, weight: weight ?? 1 };
}

const unitIs = (r: Row, unit: RegExp) => unit.test(text(r, "priceunit"));
const joined = (r: Row, ...names: string[]) => names.map((n) => text(r, n)).join(" ");

/** Grain bought now by country elevators. Leaves out organic, later delivery, and river, mill and barge bids. */
function grainBid(r: Row): Priced | null {
  const crop = ({ corn: "corn", soybeans: "soybeans", wheat: "wheat" } as const)[text(r, "commodity").toLowerCase()];
  if (!crop || !unitIs(r, /bushel/i)) return null;
  if (text(r, "saletype") !== "Bid" || text(r, "current") !== "Yes" || text(r, "conventional") !== "Conventional" || !/^country elevator/i.test(text(r, "deliverypoint"))) return null;
  return priced(crop, r);
}

/** Good-grade hay by the ton. One grade only, so a sale with more top hay in it doesn't look like a price rise. */
function hayBid(r: Row): Priced | null {
  if (!unitIs(r, /\bton\b/i) || text(r, "quality").toLowerCase() !== "good") return null;
  // Straw and stalks are in the same report, and so is organic hay when there is any.
  if (/straw|stalk|stover|organic/i.test(joined(r, "commodity", "category", "class", "conventional", "group"))) return null;
  const kind = text(r, "class");
  const tons = amount(r, "currentquantity", "quantity", "qty", "volume");
  return /alfalfa/i.test(kind) ? priced("alfalfa-hay", r, tons) : /grass|timothy/i.test(kind) ? priced("grass-hay", r, tons) : null;
}

/** Ordinary animals of a grade: average dressing, and none of the lots USDA sets apart (heavy, pygmy, heritage, yearling). */
const ordinary = (r: Row) => /^(average)?$/i.test(text(r, "dressing")) && /^(none|n\/a)?$/i.test(text(r, "lotdesc"));
const grade = (r: Row) => joined(r, "qualitygradename", "qualitygrade", "quality", "grade").trim();
const head = (r: Row) => amount(r, "headcount", "head");
const pounds = (r: Row) => amount(r, "avgweight", "averageweight", "avgwt") ?? 0;

function cattleBid(r: Row): Priced | null {
  if (!unitIs(r, /cwt/i) || !ordinary(r)) return null;
  const kind = text(r, "class").toLowerCase();
  if (kind === "steers" && /^choice(?! and prime)/i.test(grade(r))) return priced("steers", r, head(r));
  return kind === "dairy cows" && /^boner/i.test(grade(r)) ? priced("cull-cows", r, head(r)) : null;
}

// Hogs, lambs and kids each keep to one range of weights: others sell for a very different price
// a pound, so a sale with more of them would look like a price change.

function hogBid(r: Row): Priced | null {
  const market = unitIs(r, /cwt/i) && ordinary(r) && /^barrows/i.test(text(r, "class")) && pounds(r) >= 240 && pounds(r) < 350;
  return market ? priced("hogs", r, head(r)) : null;
}

function sheepBid(r: Row): Priced | null {
  if (!ordinary(r)) return null;
  const kind = text(r, "class");
  if (/^(wooled|hair breeds)/i.test(kind) && unitIs(r, /cwt/i) && /^choice/i.test(grade(r)) && pounds(r) >= 80 && pounds(r) < 110) return priced("lambs", r, head(r));
  return /^kids/i.test(kind) && unitIs(r, /unit|head/i) && /selection 1\b/i.test(grade(r)) && pounds(r) >= 60 && pounds(r) < 80 ? priced("goats", r, head(r)) : null;
}

function eggBid(r: Row): Priced | null {
  if (!["class", "size", "grade"].some((c) => /^large$/i.test(text(r, c))) || !unitIs(r, /doz/i)) return null;
  return priced("eggs", r, 1, unitIs(r, /cent|¢/i) ? 100 : 1);
}

const COSTS: [CommodityId, RegExp, RegExp][] = [
  ["urea", /^urea\b/i, /ton/i],
  ["liquid-nitrogen", /^liquid nitrogen.*30-0-0/i, /ton/i],
  ["dap", /^dap\b/i, /ton/i],
  ["potash", /^potash\b/i, /ton/i],
  ["diesel", /^no\.? ?2\.? diesel.*farm/i, /gal/i],
];
function costAsk(r: Row): Priced | null {
  const cost = COSTS.find(([, name, unit]) => ["class", "commodity", "item"].some((c) => name.test(text(r, c))) && unitIs(r, unit));
  return cost ? priced(cost[0], r) : null;
}

const READERS: Record<Exclude<ReportKind, "milk">, (r: Row) => Priced | null> = {
  grain: grainBid,
  hay: hayBid,
  cattle: cattleBid,
  hogs: hogBid,
  sheep: sheepBid,
  eggs: eggBid,
  costs: costAsk,
};

const averageOf = (bids: Bid[]) => bids.reduce((sum, b) => sum + b.average * b.weight, 0) / bids.reduce((sum, b) => sum + b.weight, 0);
const cents = (n: number) => Math.round(n * 100) / 100;

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Northeast milk, one row a year with a column for each month. */
function milkBids(rows: Row[]): Bid[] {
  return rows
    .filter((r) => text(r, "poolordername") === "Northeast")
    .flatMap((r) =>
      MONTHS.flatMap((month, i) => {
        const price = amount(r, month);
        const date = new Date(Date.UTC(Number(text(r, "reportyear")), i + 1, 0)).toISOString().slice(0, 10);
        return price == null ? [] : [{ commodity: "milk" as const, date, average: price, low: price, high: price, weight: 1 }];
      }),
    );
}

function readRows(rows: Row[], kind: ReportKind): Bid[] {
  if (kind === "milk") return milkBids(rows);
  return rows.flatMap((r) => {
    const date = dayOf(r);
    const bid = date && READERS[kind](r);
    return bid ? [{ ...bid, date }] : [];
  });
}

/** The latest price of each commodity in one report. Hay is weighted by the tons sold and animals by the head; the rest count equally. */
export function quotesFromUsda(json: unknown, source: PriceSource): Quote[] {
  const parsed = response.safeParse(json);
  if (!parsed.success) throw new PriceError("unreadable", "not a list of prices");
  const rows = parsed.data.map(plainNames);
  const bids = readRows(rows, source.kind);
  // A report with rows but no usable price means USDA changed something, not that nothing was sold.
  // The columns say what, and hold only what USDA publishes.
  if (rows.length > 0 && bids.length === 0) {
    const widest = parsed.data.reduce((a, b) => (Object.keys(b).length > Object.keys(a).length ? b : a));
    throw new PriceError("unreadable", `no usable prices in ${rows.length} rows`, JSON.stringify(widest).slice(0, 2000));
  }
  return [...new Set(bids.map((b) => b.commodity))].map((commodity) => {
    const mine = bids.filter((b) => b.commodity === commodity);
    const [date, before] = [...new Set(mine.map((b) => b.date))].sort().reverse();
    const latest = mine.filter((b) => b.date === date);
    const average = cents(averageOf(latest));
    return {
      commodity,
      sourceId: source.id,
      date,
      average,
      low: cents(Math.min(...latest.map((b) => b.low))),
      high: cents(Math.max(...latest.map((b) => b.high))),
      change: before ? cents(average - cents(averageOf(mine.filter((b) => b.date === before)))) : null,
    };
  });
}

async function ask(source: PriceSource, url: string, key?: string): Promise<Quote[]> {
  const res = await fetch(url, {
    headers: key ? { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` } : {},
    signal: AbortSignal.timeout(15_000),
  }).catch((e: Error) => {
    throw new PriceError("unavailable", e.name === "TimeoutError" ? "no answer in 15 seconds" : "no connection");
  });
  if (!res.ok) {
    // USDA answers 401 for a key it doesn't know and 403 for none; 400 and 404 mean the request is wrong.
    const reason = res.status === 401 || res.status === 403 ? "key" : res.status === 400 || res.status === 404 ? "unreadable" : "unavailable";
    throw new PriceError(reason, `error ${res.status}`);
  }
  return quotesFromUsda(await res.json().catch(() => null), source);
}

function fetchReport(source: PriceSource, key: string): Promise<Quote[]> {
  if (source.kind === "milk") {
    const year = Number(newYorkToday().slice(0, 4));
    return ask(source, `${DATAMART}/${source.id}/Milk?q=report_year=${year - 1}:${year}`);
  }
  const days = `lastDays=${LOOK_BACK_DAYS[source.frequency]}`;
  const whole = () => ask(source, `${API}/${source.id}?allSections=true&${days}`, key);
  // The section with the prices goes by different names; grain has the one name that is sure.
  if (source.kind !== "grain") return whole();
  return ask(source, `${API}/${source.id}/Report%20Detail?${days}`, key).catch((e) => {
    if (e instanceof PriceError && e.reason === "unreadable") return whole();
    throw e;
  });
}

/** The key as USDA gave it, without quotes, spaces or a trailing colon picked up while copying it. */
export const cleanKey = (key: string | undefined) => key?.replace(/^[\s"']+|[\s"':]+$/g, "") ?? "";

// Reports come out once a day at most, so this picks up a new one the same afternoon.
const TTL_MS = 2 * 60 * 60 * 1000;
const cache = new Map<number, { at: number; value: Promise<Quote[]> }>();

function reportQuotes(source: PriceSource, key: string): Promise<Quote[]> {
  const hit = cache.get(source.id);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const entry = { at: Date.now(), value: fetchReport(source, key) };
  cache.set(source.id, entry);
  entry.value.catch(() => {
    if (cache.get(source.id) === entry) cache.delete(source.id);
  });
  return entry.value;
}

/** Current prices, the same for every farm. One report failing doesn't hide the others. */
export async function marketPrices(): Promise<MarketPrices> {
  const today = newYorkToday();
  if (process.env.PRICE_DEMO_DATA === "1") return demoPrices(today);
  const key = cleanKey(process.env.USDA_MARKET_NEWS_API_KEY);
  if (!key) return { configured: false, demo: false, today, quotes: [], failed: [] };
  const results = await Promise.allSettled(SOURCES.map((s) => reportQuotes(s, key)));
  const failed: FailedReport[] = [];
  const quotes = results.flatMap((r, i) => {
    if (r.status === "fulfilled") return r.value;
    if (!(r.reason instanceof PriceError)) throw r.reason;
    console.error(`USDA report ${SOURCES[i].id}: ${r.reason.reason}, ${r.reason.detail}`);
    failed.push({ id: SOURCES[i].id, reason: r.reason.reason, detail: r.reason.detail, sample: r.reason.sample });
    return [];
  });
  return { configured: true, demo: false, today, quotes, failed };
}
