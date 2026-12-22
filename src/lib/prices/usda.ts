import { z } from "zod";
import { newYorkToday } from "@/lib/grants/programs";
import { demoPrices } from "./demo";
import { SOURCES, type CropPrices, type FailedReport, type FailReason, type PricedCrop, type PriceSource, type Quote } from "./prices";

/**
 * USDA's My Market News API. It needs a free key, sent as the user name with an
 * empty password. https://mymarketnews.ams.usda.gov/mymarketnews-api
 */
const API = "https://marsapi.ams.usda.gov/services/v1.2/reports";

/** Far enough back to find the report before the latest one. */
const LOOK_BACK_DAYS = { daily: 10, weekly: 28 };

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

/** The day a row is for, YYYY-MM-DD. */
function dayOf(r: Row): string | null {
  for (const name of ["reportdate", "reportbegindate", "reportenddate"]) {
    const m = text(r, name).match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (m) return `${m[3]}-${m[1]}-${m[2]}`;
  }
  return null;
}

const section = z.object({ results: z.array(z.record(z.string(), z.unknown())) });
/** One section, or a list of them when all are asked for. */
const response = z.union([section.transform((s) => s.results), z.array(section).transform((all) => all.flatMap((s) => s.results))]);

interface Bid {
  crop: PricedCrop;
  date: string;
  average: number;
  low: number;
  high: number;
  weight: number;
}

type Priced = Omit<Bid, "date">;

/** Grain bought now by country elevators. Leaves out organic, later delivery, and river, mill and barge bids. */
function grainBid(r: Row): Priced | null {
  const crop = ({ corn: "corn", soybeans: "soybeans", wheat: "wheat" } as const)[text(r, "commodity").toLowerCase()];
  const average = amount(r, "avgprice");
  if (!crop || average == null || !/bushel/i.test(text(r, "priceunit"))) return null;
  if (text(r, "saletype") !== "Bid" || text(r, "current") !== "Yes" || text(r, "conventional") !== "Conventional" || !/^country elevator/i.test(text(r, "deliverypoint"))) return null;
  return { crop, average, low: amount(r, "pricemin") ?? average, high: amount(r, "pricemax") ?? average, weight: 1 };
}

/** Good-grade hay by the ton. One grade only, so a sale with more top hay in it doesn't look like a price rise. */
function hayBid(r: Row): Priced | null {
  const average = amount(r, "averageprice", "avgprice", "wtdavgprice", "weightedavgprice");
  if (average == null || !/\bton\b/i.test(text(r, "priceunit")) || text(r, "quality").toLowerCase() !== "good") return null;
  // Straw and stalks are in the same report, and so is organic hay when there is any.
  if (/straw|stalk|stover|organic/i.test(["commodity", "category", "class", "conventional", "group"].map((c) => text(r, c)).join(" "))) return null;
  const kind = text(r, "class");
  const crop = /alfalfa/i.test(kind) ? "alfalfa-hay" : /grass|timothy/i.test(kind) ? "grass-hay" : null;
  if (!crop) return null;
  return { crop, average, low: amount(r, "pricemin") ?? average, high: amount(r, "pricemax") ?? average, weight: amount(r, "currentquantity", "quantity", "qty", "volume") ?? 1 };
}

const averageOf = (bids: Bid[]) => bids.reduce((sum, b) => sum + b.average * b.weight, 0) / bids.reduce((sum, b) => sum + b.weight, 0);
const cents = (n: number) => Math.round(n * 100) / 100;

/** The latest price of each crop in one report. Hay is weighted by the tons sold; grain areas count equally. */
export function quotesFromUsda(json: unknown, source: PriceSource): Quote[] {
  const parsed = response.safeParse(json);
  if (!parsed.success) throw new PriceError("unreadable", "not a list of prices");
  const rows = parsed.data.map(plainNames);
  const bids = rows.flatMap((r): Bid[] => {
    const date = dayOf(r);
    const bid = date && (source.kind === "grain" ? grainBid(r) : hayBid(r));
    return bid ? [{ ...bid, date }] : [];
  });
  // A report with rows but no usable price means USDA changed something, not that nothing was sold.
  // The columns say what, and hold only what USDA publishes.
  if (rows.length > 0 && bids.length === 0) {
    const widest = parsed.data.reduce((a, b) => (Object.keys(b).length > Object.keys(a).length ? b : a));
    throw new PriceError("unreadable", `no usable prices in ${rows.length} rows`, JSON.stringify(widest).slice(0, 2000));
  }
  return [...new Set(bids.map((b) => b.crop))].map((crop) => {
    const mine = bids.filter((b) => b.crop === crop);
    const [date, before] = [...new Set(mine.map((b) => b.date))].sort().reverse();
    const latest = mine.filter((b) => b.date === date);
    const average = cents(averageOf(latest));
    return {
      crop,
      sourceId: source.id,
      date,
      average,
      low: cents(Math.min(...latest.map((b) => b.low))),
      high: cents(Math.max(...latest.map((b) => b.high))),
      change: before ? cents(average - cents(averageOf(mine.filter((b) => b.date === before)))) : null,
    };
  });
}

async function ask(source: PriceSource, key: string, path: string): Promise<Quote[]> {
  const res = await fetch(`${API}/${source.id}${path}lastDays=${LOOK_BACK_DAYS[source.frequency]}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` },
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

/** Asks for the section with the prices, and for the whole report when USDA doesn't have it under that name. */
const fetchReport = (source: PriceSource, key: string): Promise<Quote[]> =>
  ask(source, key, "/Report%20Detail?").catch((e) => {
    if (e instanceof PriceError && e.reason === "unreadable") return ask(source, key, "?allSections=true&");
    throw e;
  });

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
export async function cropPrices(): Promise<CropPrices> {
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
