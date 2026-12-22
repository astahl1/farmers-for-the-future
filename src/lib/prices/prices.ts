import { z } from "zod";
import type { FarmSummary } from "@/lib/farmSummary";
import type { FarmType } from "@/lib/farmTypes";

/**
 * Farm commodity prices from USDA Market News: what farmers are paid, and what
 * fertilizer and fuel cost them. Each comes from the reports nearest to New York.
 */

export type PriceUnit = "bu" | "ton" | "cwt" | "head" | "dozen" | "gal";
export const UNIT_NAMES: Record<PriceUnit, string> = { bu: "bu", ton: "ton", cwt: "100 lb", head: "head", dozen: "dozen", gal: "gal" };

/** Which kind of report a commodity is read from; each kind has its reader in usda.ts. */
export type ReportKind = "grain" | "hay" | "milk" | "cattle" | "hogs" | "sheep" | "eggs" | "costs";

export interface PriceSource {
  /** USDA's report number. */
  id: number;
  /** Shown over the price. */
  place: string;
  report: string;
  frequency: "daily" | "weekly" | "every two weeks" | "monthly";
  kind: ReportKind;
  /** The report as USDA publishes it, for checking a price. */
  url: string;
}

const viewReport = (id: number) => `https://mymarketnews.ams.usda.gov/viewReport/${id}`;

export const SOURCES: PriceSource[] = [
  { id: 2851, place: "Ohio", report: "Ohio Daily Grain Bids", frequency: "daily", kind: "grain", url: viewReport(2851) },
  { id: 3091, place: "Pennsylvania", report: "Pennsylvania Grain Bids", frequency: "weekly", kind: "grain", url: viewReport(3091) },
  { id: 1716, place: "New Holland, PA auction", report: "Wolgemuth Hay Auction", frequency: "weekly", kind: "hay", url: viewReport(1716) },
  { id: 3351, place: "Northeast", report: "Uniform Milk Prices", frequency: "monthly", kind: "milk", url: "https://www.ams.usda.gov/mnreports/ams_3351.pdf" },
  { id: 2011, place: "New York auctions", report: "New York Weekly Cattle Auction Summary", frequency: "weekly", kind: "cattle", url: viewReport(2011) },
  { id: 1919, place: "Pennsylvania auctions", report: "Pennsylvania Weekly Cattle Auction Summary", frequency: "weekly", kind: "cattle", url: viewReport(1919) },
  { id: 3633, place: "Middleburg, PA auction", report: "Middleburg Slaughter Hog Sale", frequency: "weekly", kind: "hogs", url: viewReport(3633) },
  { id: 1913, place: "New Holland, PA auction", report: "New Holland Sheep and Goat Auction", frequency: "weekly", kind: "sheep", url: viewReport(1913) },
  { id: 2734, place: "New York", report: "Daily New York Shell Egg", frequency: "daily", kind: "eggs", url: viewReport(2734) },
  { id: 3159, place: "North Carolina", report: "North Carolina Production Cost Report", frequency: "every two weeks", kind: "costs", url: viewReport(3159) },
];

export const GROUPS = [
  { id: "crops", label: "Crops" },
  { id: "animals", label: "Milk, eggs and animals" },
  { id: "costs", label: "What you pay" },
] as const;

export interface Commodity {
  id: string;
  label: string;
  unit: PriceUnit;
  kind: ReportKind;
  group: (typeof GROUPS)[number]["id"];
  /** What the price is and isn't, when the label doesn't say it all. */
  note?: string;
  /** The crop's names in the farm's own records, for its break-even. */
  farmCrops?: readonly string[];
}

/** In the order they are shown. Ids are saved in the database, so don't rename them. */
export const COMMODITIES = [
  { id: "corn", label: "Corn", unit: "bu", kind: "grain", group: "crops", farmCrops: ["Corn"] },
  { id: "soybeans", label: "Soybeans", unit: "bu", kind: "grain", group: "crops", farmCrops: ["Soybeans"] },
  { id: "wheat", label: "Wheat", unit: "bu", kind: "grain", group: "crops", farmCrops: ["Wheat"] },
  { id: "grass-hay", label: "Grass hay", unit: "ton", kind: "hay", group: "crops", note: "Good grade", farmCrops: ["Hay"] },
  { id: "alfalfa-hay", label: "Alfalfa hay", unit: "ton", kind: "hay", group: "crops", note: "Good grade, alfalfa and alfalfa mixes", farmCrops: ["Alfalfa"] },
  { id: "milk", label: "Milk", unit: "cwt", kind: "milk", group: "animals", note: "Average minimum for the month, before your premiums and deductions" },
  { id: "steers", label: "Beef steers", unit: "cwt", kind: "cattle", group: "animals", note: "Finished, Choice grade, live weight" },
  { id: "cull-cows", label: "Cull dairy cows", unit: "cwt", kind: "cattle", group: "animals", note: "Boner grade, live weight" },
  { id: "hogs", label: "Hogs", unit: "cwt", kind: "hogs", group: "animals", note: "Barrows and gilts, 240 to 350 lb, live weight" },
  { id: "lambs", label: "Lambs", unit: "cwt", kind: "sheep", group: "animals", note: "Choice grade, 80 to 110 lb, live weight" },
  { id: "goats", label: "Goats", unit: "head", kind: "sheep", group: "animals", note: "Kids, top grade, 60 to 80 lb" },
  { id: "eggs", label: "Eggs", unit: "dozen", kind: "eggs", group: "animals", note: "Large white from caged hens. What stores pay, not farms" },
  { id: "urea", label: "Urea", unit: "ton", kind: "costs", group: "costs", note: "46-0-0" },
  { id: "liquid-nitrogen", label: "Liquid nitrogen", unit: "ton", kind: "costs", group: "costs", note: "30-0-0" },
  { id: "dap", label: "DAP", unit: "ton", kind: "costs", group: "costs", note: "18-46-0" },
  { id: "potash", label: "Potash", unit: "ton", kind: "costs", group: "costs", note: "0-0-60" },
  { id: "diesel", label: "Farm diesel", unit: "gal", kind: "costs", group: "costs", note: "No. 2, for farm use" },
] as const satisfies readonly Commodity[];

export type CommodityId = (typeof COMMODITIES)[number]["id"];
const IDS = COMMODITIES.map((c) => c.id) as [CommodityId, ...CommodityId[]];

const CROPS: CommodityId[] = ["corn", "soybeans", "wheat", "grass-hay", "alfalfa-hay"];
const FERTILIZER_AND_FUEL: CommodityId[] = ["urea", "liquid-nitrogen", "dap", "potash", "diesel"];
/** Animal farms also buy feed, so they start with the crops they feed. */
const DEFAULTS: Partial<Record<FarmType, CommodityId[]>> = {
  field_crops: [...CROPS, ...FERTILIZER_AND_FUEL],
  dairy: ["milk", "cull-cows", "corn", "soybeans", "grass-hay", "alfalfa-hay", "diesel"],
  beef: ["steers", "corn", "grass-hay", "alfalfa-hay", "diesel"],
  poultry: ["eggs", "corn", "soybeans", "diesel"],
  hogs: ["hogs", "corn", "soybeans", "diesel"],
  sheep_goats: ["lambs", "goats", "corn", "grass-hay", "alfalfa-hay", "diesel"],
  produce: FERTILIZER_AND_FUEL,
};

const inOrder = (ids: readonly string[]) => IDS.filter((id) => ids.includes(id));

/** What a farm sees until someone picks: what its type of farm sells and buys. */
export const defaultCommodities = (type: FarmType) => inOrder(DEFAULTS[type] ?? IDS);
/** Saved ids that still exist, so dropping a commodity can't break a saved choice. */
export const knownCommodities = (saved: readonly string[]) => inOrder(saved);
export const commoditiesUpdate = z.object({ commodities: z.array(z.enum(IDS, "That commodity doesn't exist.")).max(100) });

export interface Quote {
  commodity: CommodityId;
  sourceId: number;
  /** The day the prices are for, YYYY-MM-DD; the last of the month for monthly ones. */
  date: string;
  /** Dollars per unit. */
  average: number;
  low: number;
  high: number;
  /** Against the report before it, or null when there isn't a recent one. */
  change: number | null;
}

export interface MarketPrices {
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

/** Days after which a report is too old to pass for today's price; allows for weekends and a holiday, and for milk coming out weeks after the month ends. */
const FRESH_DAYS = { daily: 5, weekly: 10, "every two weeks": 21, monthly: 75 };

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
export function breakEvenFor(crop: Commodity, summary: FarmSummary): BreakEven | null {
  const names = crop.farmCrops ?? [];
  const planted = summary.fields.filter((f) => f.crop && names.includes(f.crop));
  const usable = planted.filter((f) => f.yieldPerAcre && f.costPerAcre && f.yieldUnit === crop.unit);
  if (usable.length === 0) return null;
  const cost = usable.reduce((sum, f) => sum + f.costPerAcre! * f.acres, 0);
  const amount = usable.reduce((sum, f) => sum + f.yieldPerAcre! * f.acres, 0);
  return { price: Math.round((cost / amount) * 100) / 100, fields: usable.length, leftOut: planted.length - usable.length };
}

/** What GET /api/prices returns: the prices, and which of them this person wants to see. */
export interface PricesData extends MarketPrices {
  chosen: CommodityId[];
}
