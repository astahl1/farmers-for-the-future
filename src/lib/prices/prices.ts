import type { FarmSummary } from "@/lib/farmSummary";

/**
 * What buyers are paying for crops, from USDA Market News reports. USDA's list
 * of state grain reports has none for New York, so these are the nearest ones.
 */

export type PriceUnit = "bu" | "ton";

export interface PriceSource {
  /** USDA's report number. */
  id: number;
  /** Column heading in the widget. */
  place: string;
  report: string;
  frequency: "daily" | "weekly";
  kind: "grain" | "hay";
  /** The report as USDA publishes it, for checking a price. */
  url: string;
}

export const SOURCES: PriceSource[] = [
  { id: 2851, place: "Ohio", report: "Ohio Daily Grain Bids", frequency: "daily", kind: "grain", url: "https://mymarketnews.ams.usda.gov/viewReport/2851" },
  { id: 3091, place: "Pennsylvania", report: "Pennsylvania Grain Bids", frequency: "weekly", kind: "grain", url: "https://mymarketnews.ams.usda.gov/viewReport/3091" },
  { id: 1716, place: "New Holland, PA auction", report: "Wolgemuth Hay Auction", frequency: "weekly", kind: "hay", url: "https://mymarketnews.ams.usda.gov/viewReport/1716" },
];

export const PRICED_CROPS = [
  { id: "corn", label: "Corn", unit: "bu", kind: "grain", farmCrops: ["Corn"] },
  { id: "soybeans", label: "Soybeans", unit: "bu", kind: "grain", farmCrops: ["Soybeans"] },
  { id: "wheat", label: "Wheat", unit: "bu", kind: "grain", farmCrops: ["Wheat"] },
  { id: "grass-hay", label: "Grass hay, good grade", unit: "ton", kind: "hay", farmCrops: ["Hay"] },
  { id: "alfalfa-hay", label: "Alfalfa and alfalfa mix, good grade", unit: "ton", kind: "hay", farmCrops: ["Alfalfa"] },
] as const satisfies readonly { id: string; label: string; unit: PriceUnit; kind: PriceSource["kind"]; farmCrops: readonly string[] }[];

export type PricedCrop = (typeof PRICED_CROPS)[number]["id"];

export interface Quote {
  crop: PricedCrop;
  sourceId: number;
  /** The day the prices are for, YYYY-MM-DD. */
  date: string;
  /** Dollars per unit. */
  average: number;
  low: number;
  high: number;
  /** Against the report before it, or null when there isn't a recent one. */
  change: number | null;
}

export interface CropPrices {
  /** False until the site has a USDA key. */
  configured: boolean;
  /** True when the numbers are made up (PRICE_DEMO_DATA=1). */
  demo: boolean;
  /** Today in New York, YYYY-MM-DD. */
  today: string;
  quotes: Quote[];
  /** Reports that couldn't be loaded, and why. */
  failed: FailedReport[];
}

/** USDA refused the site's key, didn't answer properly, or sent something the app can't read. */
export type FailReason = "key" | "unavailable" | "unreadable";

export interface FailedReport {
  id: number;
  reason: FailReason;
  /** What USDA answered, for whoever looks into it. Never holds the key. */
  detail: string;
  /** One of USDA's rows, when the app didn't recognize the prices in it. */
  sample?: string;
}

/** Days after which a report is too old to pass for today's price; allows for weekends and a holiday. */
const FRESH_DAYS = { daily: 5, weekly: 10 };

export const isOld = (quote: Quote, source: PriceSource, today: string) =>
  Date.parse(today) - Date.parse(quote.date) > FRESH_DAYS[source.frequency] * 86_400_000;

export interface BreakEven {
  /** Dollars per unit needed to cover the costs recorded so far. */
  price: number;
  fields: number;
  /** Fields of the crop left out because they have no yield or no costs yet. */
  leftOut: number;
}

/** The farm's break-even for a crop: all its costs over all it yielded, on fields that have both. */
export function breakEvenFor(crop: (typeof PRICED_CROPS)[number], summary: FarmSummary): BreakEven | null {
  const names: readonly string[] = crop.farmCrops;
  const planted = summary.fields.filter((f) => f.crop && names.includes(f.crop));
  const usable = planted.filter((f) => f.yieldPerAcre && f.costPerAcre && f.yieldUnit === crop.unit);
  if (usable.length === 0) return null;
  const cost = usable.reduce((sum, f) => sum + f.costPerAcre! * f.acres, 0);
  const amount = usable.reduce((sum, f) => sum + f.yieldPerAcre! * f.acres, 0);
  return { price: Math.round((cost / amount) * 100) / 100, fields: usable.length, leftOut: planted.length - usable.length };
}
