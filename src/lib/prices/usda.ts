import { z } from "zod";
import { newYorkToday } from "@/lib/grants/programs";
import { demoPrices } from "./demo";
import { SOURCES, type CropPrices, type PricedCrop, type PriceSource, type Quote } from "./prices";

/**
 * USDA's My Market News API. It needs a free key, sent as the user name with an
 * empty password. https://mymarketnews.ams.usda.gov/mymarketnews-api
 */
const API = "https://marsapi.ams.usda.gov/services/v1.2/reports";

/** Far enough back to find the report before the latest one. */
const LOOK_BACK_DAYS = { daily: 10, weekly: 28 };

export class PriceError extends Error {}

const text = z.string().nullish().transform((v) => v?.trim() ?? "");
const number = z
  .union([z.number(), z.string()])
  .nullish()
  .transform((v) => {
    const n = v == null || v === "" ? NaN : Number(String(v).replace(/[$,]/g, ""));
    return Number.isFinite(n) && n > 0 ? n : null;
  });

// USDA's own field names, spaces and capitals included.
const row = z.object({
  report_date: z.string().regex(/^\d{2}\/\d{2}\/\d{4}/),
  commodity: text,
  class: text,
  price_unit: text,
  conventional: text,
  "sale Type": text,
  delivery_point: text,
  current: text,
  avg_price: number,
  "price Min": number,
  "price Max": number,
  quality: text,
  average_Price: number,
  price_Min: number,
  price_Max: number,
  current_Quantity: number,
});
type Row = z.output<typeof row>;
const response = z.object({ results: z.array(row) });

interface Bid {
  crop: PricedCrop;
  date: string;
  average: number;
  low: number;
  high: number;
  weight: number;
}

const isoFromUs = (d: string) => `${d.slice(6, 10)}-${d.slice(0, 2)}-${d.slice(3, 5)}`;

/** Grain bought now by country elevators. Leaves out organic, later delivery, and river, mill and barge bids. */
function grainBid(r: Row): Bid | null {
  const crop = ({ corn: "corn", soybeans: "soybeans", wheat: "wheat" } as const)[r.commodity.toLowerCase()];
  if (!crop || r.avg_price == null || !/bushel/i.test(r.price_unit)) return null;
  if (r["sale Type"] !== "Bid" || r.current !== "Yes" || r.conventional !== "Conventional" || !/^country elevator/i.test(r.delivery_point)) return null;
  return { crop, date: isoFromUs(r.report_date), average: r.avg_price, low: r["price Min"] ?? r.avg_price, high: r["price Max"] ?? r.avg_price, weight: 1 };
}

/** Good-grade hay by the ton. One grade only, so a sale with more top hay in it doesn't look like a price rise. */
function hayBid(r: Row): Bid | null {
  if (r.commodity.toLowerCase() !== "hay" || r.average_Price == null || !/ton/i.test(r.price_unit) || r.quality !== "Good" || r.conventional === "Organic") return null;
  const crop = /alfalfa/i.test(r.class) ? "alfalfa-hay" : /grass|timothy/i.test(r.class) ? "grass-hay" : null;
  if (!crop) return null;
  return { crop, date: isoFromUs(r.report_date), average: r.average_Price, low: r.price_Min ?? r.average_Price, high: r.price_Max ?? r.average_Price, weight: r.current_Quantity ?? 1 };
}

const averageOf = (bids: Bid[]) => bids.reduce((sum, b) => sum + b.average * b.weight, 0) / bids.reduce((sum, b) => sum + b.weight, 0);
const cents = (n: number) => Math.round(n * 100) / 100;

/** The latest price of each crop in one report. Hay is weighted by the tons sold; grain areas count equally. */
export function quotesFromUsda(json: unknown, source: PriceSource): Quote[] {
  const parsed = response.safeParse(json);
  if (!parsed.success) throw new PriceError(`USDA report ${source.id} came back in a form the app couldn't read.`);
  const bids = parsed.data.results.flatMap((r) => (source.kind === "grain" ? grainBid(r) : hayBid(r)) ?? []);
  // A report with rows but no usable price means USDA changed something, not that nothing was sold.
  if (parsed.data.results.length > 0 && bids.length === 0) throw new PriceError(`USDA report ${source.id} had no prices the app recognized.`);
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

async function fetchReport(source: PriceSource, key: string): Promise<Quote[]> {
  const res = await fetch(`${API}/${source.id}/Report%20Detail?lastDays=${LOOK_BACK_DAYS[source.frequency]}`, {
    headers: { Authorization: `Basic ${Buffer.from(`${key}:`).toString("base64")}` },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res?.ok) throw new PriceError(`USDA report ${source.id} couldn't be loaded (${res?.status ?? "no answer"}).`);
  return quotesFromUsda(await res.json().catch(() => null), source);
}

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
  const key = process.env.USDA_MARKET_NEWS_API_KEY;
  if (!key) return { configured: false, demo: false, today, quotes: [], failed: [] };
  const results = await Promise.allSettled(SOURCES.map((s) => reportQuotes(s, key)));
  const failed: number[] = [];
  const quotes = results.flatMap((r, i) => {
    if (r.status === "fulfilled") return r.value;
    if (!(r.reason instanceof PriceError)) throw r.reason;
    console.error(r.reason.message);
    failed.push(SOURCES[i].id);
    return [];
  });
  return { configured: true, demo: false, today, quotes, failed };
}
