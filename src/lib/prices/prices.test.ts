import { afterEach, describe, expect, it, vi } from "vitest";
import { summarizeFarm, type FieldYear } from "@/lib/farmSummary";
import { breakEvenFor, COMMODITIES, defaultCommodities, isOld, knownCommodities, SOURCES } from "./prices";
import { cleanKey, marketPrices, PriceError, quotesFromUsda } from "./usda";

const source = (id: number) => SOURCES.find((s) => s.id === id)!;
const ohio = source(2851);
const hayAuction = source(1716);
const grain = (over: object = {}) => ({
  report_date: "12/21/2026", commodity: "Corn", class: "Yellow", price_unit: "$ Per Bushel", conventional: "Conventional", "sale Type": "Bid",
  delivery_point: "Country Elevators", current: "Yes", avg_price: 4, "price Min": 3.9, "price Max": 4.1, ...over,
});
const hay = (over: object = {}) => ({
  report_date: "12/21/2026", commodity: "Hay", class: "Orchard Grass", quality: "Good", price_Unit: "Per Ton", average_Price: 200, price_Min: 180, price_Max: 220,
  current_Quantity: 10, ...over,
});

describe("USDA grain bids", () => {
  it("averages the areas on the latest date and compares with the report before", () => {
    const results = [grain(), grain({ avg_price: 4.4, "price Max": "4.5" }), grain({ report_date: "12/18/2026", avg_price: "4.10" }), grain({ report_date: "12/17/2026", avg_price: 9 })];
    expect(quotesFromUsda({ results }, ohio)).toEqual([{ commodity: "corn", sourceId: 2851, date: "2026-12-21", average: 4.2, low: 3.9, high: 4.5, change: 0.1 }]);
  });

  it("leaves out organic, later delivery, river terminals and other units", () => {
    const skipped = [{ conventional: "Organic" }, { current: "No" }, { delivery_point: "Terminal Elevators" }, { price_unit: "$ Per Cwt" }, { "sale Type": "Offer" }];
    const quotes = quotesFromUsda({ results: [grain(), ...skipped.map((s) => grain({ ...s, avg_price: 13 }))] }, ohio);
    expect(quotes[0]).toMatchObject({ average: 4, change: null });
  });

  it("orders dates across a new year", () => {
    const quotes = quotesFromUsda({ results: [grain({ report_date: "12/31/2026", avg_price: 3 }), grain({ report_date: "01/04/2027" })] }, ohio);
    expect(quotes[0]).toMatchObject({ date: "2027-01-04", average: 4, change: 1 });
  });

  it("dates a report that covers a week by its last day", () => {
    const week = grain({ report_date: "12/14/2026", report_begin_date: "12/14/2026", report_end_date: "12/19/2026" });
    expect(quotesFromUsda({ results: [week] }, ohio)[0].date).toBe("2026-12-19");
  });

  it("fails loudly when the answer changes shape, but not when it is empty", () => {
    expect(() => quotesFromUsda({ message: "no" }, ohio)).toThrow(PriceError);
    expect(() => quotesFromUsda({ results: [grain({ avg_price: undefined })] }, ohio)).toThrow(PriceError);
    expect(quotesFromUsda({ results: [] }, ohio)).toEqual([]);
  });
});

describe("USDA hay auction", () => {
  it("matches the averages worked out by hand from the December 21, 2026 report", () => {
    const sold = [["Grass", 102.61, 273.41], ["Grass", 2.07, 260], ["Orchard Grass", 39.13, 307.8], ["Alfalfa", 23.98, 320.43], ["Alfalfa", 6.15, 257.15], ["Alfalfa/Grass Mix", 5, 300], ["Alfalfa/Orchard Mix", 22.07, 296.21], ["Alfalfa/Orchard Mix", 3.37, 280]];
    const results = sold.map(([kind, tons, price]) => hay({ class: kind, current_Quantity: tons, average_Price: price }));
    const quotes = quotesFromUsda({ results }, hayAuction);
    expect(quotes.map((q) => [q.commodity, Math.round(q.average)])).toEqual([["grass-hay", 283], ["alfalfa-hay", 301]]);
  });

  it("reads the column names USDA uses in its other hay reports, where 0 means no average", () => {
    const row = { report_begin_date: "12/21/2026", category: "Hay (Conventional)", class: "Alfalfa", quality: "Good", price_Unit: "Per Ton", price_Min: 295, price_Max: 365, average_Price: 0, wtd_Avg_Price: 320.43 };
    expect(quotesFromUsda({ results: [row, { ...row, category: "Hay (Organic)", wtd_Avg_Price: 500 }, { ...row, price_Unit: "Per Bale", wtd_Avg_Price: 9 }] }, hayAuction)).toMatchObject([
      { commodity: "alfalfa-hay", date: "2026-12-21", average: 320.43, low: 295, high: 365 },
    ]);
  });

  it("weights good-grade hay by tons and keeps alfalfa apart from grass", () => {
    const results = [hay(), hay({ average_Price: 260, current_Quantity: 30 }), hay({ class: "Alfalfa/Grass Mix", average_Price: 240 }), hay({ quality: "Premium", average_Price: 400 }), hay({ commodity: "Straw", class: "Wheat" })];
    expect(quotesFromUsda({ results }, hayAuction).map((q) => [q.commodity, q.average])).toEqual([["grass-hay", 245], ["alfalfa-hay", 240]]);
  });
});

/** Rows as in the reports of December 2026, in the columns USDA uses for auctions. */
const animal = (cls: string, quality: string, headCount: number, avgWeight: number, avgPrice: number, over: object = {}) => ({
  report_date: "12/19/2026", class: cls, quality_grade_name: quality, head_count: headCount, avg_weight: avgWeight, avg_price: avgPrice, avg_price_min: avgPrice - 5,
  avg_price_max: avgPrice + 5, price_unit: "Per Cwt", dressing: "Average", lot_desc: "None", ...over,
});
const read = (id: number, results: object[]) => quotesFromUsda({ results }, source(id)).map((q) => [q.commodity, q.average, q.low, q.high]);

describe("USDA animal auctions", () => {
  it("weights Choice steers and boner cows by the head and leaves out other lots", () => {
    const rows = [
      animal("Steers", "Choice 2-3", 10, 1445, 190), animal("Steers", "Choice 2-3", 30, 1500, 194), animal("Steers", "Choice and Prime 3-4", 10, 1500, 210),
      animal("Steers", "Choice 2-3", 50, 1851, 173, { lot_desc: "Heavy Weight" }), animal("Steers", "Choice 2-3", 6, 1678, 212, { dressing: "High" }),
      animal("Dairy Steers", "Choice 2-3", 16, 1665, 168), animal("Dairy Cows", "Boner 80-85%", 241, 1522, 108.21), animal("Cows", "Boner 80-85%", 47, 1390, 110),
    ];
    expect(read(2011, rows)).toEqual([["steers", 193, 185, 199], ["cull-cows", 108.21, 103.21, 113.21]]);
  });

  it("reads hogs, lambs and kids of one weight range each", () => {
    expect(read(3633, [animal("Barrows & Gilts", "U.S. 1-2", 27, 288, 64), animal("Barrows & Gilts", "U.S. 1-2", 3, 285, 85, { lot_desc: "Heritage Breeds" }), animal("Barrows & Gilts", "U.S. 1", 17, 131, 61), animal("Sows", "U.S. 1-2", 10, 610, 51)])).toEqual([["hogs", 64, 59, 69]]);
    const unit = { price_unit: "Per Unit" };
    const rows = [
      animal("Wooled & Shorn", "Choice 1-3", 75, 95, 350), animal("Hair Breeds", "Choice 1-3", 25, 83, 358), animal("Wooled & Shorn", "Choice 1-3", 58, 66, 411), animal("Ewes", "Good 2-3", 49, 95, 190),
      animal("Kids", "Selection 1", 142, 63, 289, unit), animal("Kids", "Selection 2", 5, 60, 262, unit), animal("Kids", "Selection 1", 24, 65, 78, { ...unit, lot_desc: "Pygmies" }),
    ];
    expect(read(1913, rows)).toEqual([["lambs", 352, 345, 363], ["goats", 289, 284, 294]]);
  });
});

describe("milk, eggs and costs", () => {
  it("takes the latest Northeast month from USDA's year-wide rows", () => {
    const year = (reportYear: number, months: object, area = "Northeast") => ({ report_year: reportYear, Pool_Order_Name: area, ...months });
    const results = [year(2025, { nov: "17.35", dec: "17.67" }), year(2026, { sep: "19.19", oct: "19.93", nov: null, dec: null }), year(2026, { oct: "24.30", nov: "25.69" }, "Florida")];
    expect(quotesFromUsda({ results }, source(3351))).toEqual([{ commodity: "milk", sourceId: 3351, date: "2026-10-31", average: 19.93, low: 19.93, high: 19.93, change: 0.74 }]);
    expect(quotesFromUsda({ results: results.slice(0, 1) }, source(3351))[0].date).toBe("2025-12-31");
  });

  it("turns cents a dozen into dollars, for large eggs only", () => {
    const egg = (cls: string, avg: number) => ({ report_date: "12/21/2026", class: cls, price_unit: "Cents Per Dozen", price_min: avg - 2, price_max: avg + 2, avg_price: avg });
    expect(read(2734, [egg("Extra Large", 104), egg("Large", 102), egg("Medium", 71)])).toEqual([["eggs", 1.02, 1, 1.04]]);
  });

  it("matches fertilizer and diesel by name and unit", () => {
    const ask = (cls: string, unit: string, avg: string) => ({ report_date: "12/11/2026", class: cls, price_Unit: unit, wtd_Avg_Price: avg });
    const ton = "Per Ton";
    const rows = [
      ask("Urea (46-0-0)", ton, "767.50"), ask("DAP (Diammonium Phosphate 18-46-0)", ton, "985.50"), ask("Liquid Nitrogen (30-0-0)", ton, "640"), ask("Potash (Red 0-0-60)", ton, "1,557.67"),
      ask("Lime", ton, "85.33"), ask("No. 2 Diesel (Farm)", "Per Gallon", "4.00"), ask("Propane", "Per Gallon", "1.59"),
    ];
    expect(read(3159, rows).map(([id, price]) => [id, price])).toEqual([["urea", 767.5], ["dap", 985.5], ["liquid-nitrogen", 640], ["potash", 1557.67], ["diesel", 4]]);
  });
});

describe("picking commodities", () => {
  it("has unique ids, and a report for each", () => {
    expect(new Set(COMMODITIES.map((c) => c.id)).size).toBe(COMMODITIES.length);
    expect(COMMODITIES.every((c) => SOURCES.some((s) => s.kind === c.kind))).toBe(true);
  });

  it("starts with what suits the farm and drops saved ids that are gone", () => {
    expect(defaultCommodities("dairy")).toContain("milk");
    expect(defaultCommodities("field_crops")).not.toContain("milk");
    expect(defaultCommodities("mixed")).toHaveLength(COMMODITIES.length);
    expect(knownCommodities(["milk", "retired", "corn"])).toEqual(["corn", "milk"]);
  });
});

describe("break-even", () => {
  const field = (fieldId: string, acres: number, season: Partial<NonNullable<FieldYear["season"]>> | null, land: number | null = 400): FieldYear => ({
    fieldId, fieldName: fieldId, acres, landCostPerAcre: land,
    season: season && { id: fieldId, crop: "Corn", yieldPerAcre: null, pricePerUnit: null, yieldUnit: "bu", inputs: [], labor: [], ...season },
  });
  const corn = COMMODITIES[0];

  it("spreads costs over all bushels, without needing a sale price", () => {
    const farm = summarizeFarm(2026, [field("a", 10, { yieldPerAcre: 100 }), field("b", 30, { yieldPerAcre: 200 }), field("c", 5, {}), field("d", 5, { crop: "Wheat", yieldPerAcre: 10 }), field("e", 5, null)]);
    expect(breakEvenFor(corn, farm)).toEqual({ price: 2.29, fields: 2, leftOut: 1 });
  });

  it("says nothing without costs or in another unit", () => {
    expect(breakEvenFor(corn, summarizeFarm(2026, [field("a", 10, { yieldPerAcre: 100 }, null)]))).toBeNull();
    expect(breakEvenFor(corn, summarizeFarm(2026, [field("a", 10, { yieldPerAcre: 4, yieldUnit: "ton" })]))).toBeNull();
  });
});

describe("asking USDA", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const answerWith = (answer: (url: string) => Response | Promise<Response>) => {
    vi.stubEnv("USDA_MARKET_NEWS_API_KEY", "abc");
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetch = vi.fn(async (url: string, init?: RequestInit) => (void init, answer(url)));
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  it("cleans up a pasted key", () => {
    expect(cleanKey(' "abc+/=":\n')).toBe("abc+/=");
    expect(cleanKey(undefined)).toBe("");
  });

  it("tells a refused key from USDA being down", async () => {
    answerWith((url) => new Response("", { status: url.includes("datamart") ? 503 : 401 }));
    expect((await marketPrices()).failed.map((f) => f.reason)).toEqual(SOURCES.map((s) => (s.kind === "milk" ? "unavailable" : "key")));
    answerWith(() => new Response("", { status: 503 }));
    expect((await marketPrices()).failed[0]).toEqual({ id: 2851, reason: "unavailable", detail: "error 503" });
    answerWith(() => Promise.reject(new TypeError("fetch failed")));
    expect((await marketPrices()).failed[0].reason).toBe("unavailable");
  });

  it("falls back to the whole report when the section has another name", async () => {
    const all = (r: object) => Response.json([{ reportSection: "Report Header", results: [{ report_date: "12/21/2026" }] }, { reportSection: "Report Details", results: [r] }]);
    const fetch = answerWith((url) => (url.includes("allSections") ? all(url.includes("/1716") ? hay() : grain()) : new Response("", { status: 404 })));
    const { quotes, failed } = await marketPrices();
    expect(failed.map((f) => f.id)).not.toContain(2851);
    expect(quotes.map((q) => q.commodity)).toEqual(["corn", "corn", "grass-hay"]);
    expect(new Headers(fetch.mock.calls[0][1]?.headers).get("authorization")).toBe(`Basic ${btoa("abc:")}`);
  });
});

it("marks a daily price old after five days and a weekly one after ten", () => {
  const quote = { commodity: "corn", sourceId: 2851, date: "2026-12-10", average: 4, low: 4, high: 4, change: null } as const;
  expect(isOld(quote, ohio, "2026-12-15")).toBe(false);
  expect(isOld(quote, ohio, "2026-12-16")).toBe(true);
  expect(isOld(quote, hayAuction, "2026-12-20")).toBe(false);
  expect(isOld(quote, hayAuction, "2026-12-21")).toBe(true);
});
