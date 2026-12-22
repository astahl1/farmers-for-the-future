import { describe, expect, it } from "vitest";
import { summarizeFarm, type FieldYear } from "@/lib/farmSummary";
import { breakEvenFor, isOld, PRICED_CROPS, SOURCES } from "./prices";
import { PriceError, quotesFromUsda } from "./usda";

const [ohio, , hayAuction] = SOURCES;
const grain = (over: object = {}) => ({
  report_date: "12/21/2026", commodity: "Corn", class: "Yellow", price_unit: "$ Per Bushel", conventional: "Conventional", "sale Type": "Bid",
  delivery_point: "Country Elevators", current: "Yes", avg_price: 4, "price Min": 3.9, "price Max": 4.1, ...over,
});
const hay = (over: object = {}) => ({
  report_date: "12/21/2026", commodity: "Hay", class: "Orchard Grass", quality: "Good", price_unit: "Per Ton", average_Price: 200, price_Min: 180, price_Max: 220,
  current_Quantity: 10, ...over,
});

describe("USDA grain bids", () => {
  it("averages the areas on the latest date and compares with the report before", () => {
    const results = [grain(), grain({ avg_price: 4.4, "price Max": "4.5" }), grain({ report_date: "12/18/2026", avg_price: "4.10" }), grain({ report_date: "12/17/2026", avg_price: 9 })];
    expect(quotesFromUsda({ results }, ohio)).toEqual([{ crop: "corn", sourceId: 2851, date: "2026-12-21", average: 4.2, low: 3.9, high: 4.5, change: 0.1 }]);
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
    expect(quotes.map((q) => [q.crop, Math.round(q.average)])).toEqual([["grass-hay", 283], ["alfalfa-hay", 301]]);
  });

  it("weights good-grade hay by tons and keeps alfalfa apart from grass", () => {
    const results = [hay(), hay({ average_Price: 260, current_Quantity: 30 }), hay({ class: "Alfalfa/Grass Mix", average_Price: 240 }), hay({ quality: "Premium", average_Price: 400 }), hay({ commodity: "Straw", class: "Wheat" })];
    expect(quotesFromUsda({ results }, hayAuction).map((q) => [q.crop, q.average])).toEqual([["grass-hay", 245], ["alfalfa-hay", 240]]);
  });
});

describe("break-even", () => {
  const field = (fieldId: string, acres: number, season: Partial<NonNullable<FieldYear["season"]>> | null, land: number | null = 400): FieldYear => ({
    fieldId, fieldName: fieldId, acres, landCostPerAcre: land,
    season: season && { id: fieldId, crop: "Corn", yieldPerAcre: null, pricePerUnit: null, yieldUnit: "bu", inputs: [], labor: [], ...season },
  });
  const corn = PRICED_CROPS[0];

  it("spreads costs over all bushels, without needing a sale price", () => {
    const farm = summarizeFarm(2026, [field("a", 10, { yieldPerAcre: 100 }), field("b", 30, { yieldPerAcre: 200 }), field("c", 5, {}), field("d", 5, { crop: "Wheat", yieldPerAcre: 10 }), field("e", 5, null)]);
    expect(breakEvenFor(corn, farm)).toEqual({ price: 2.29, fields: 2, leftOut: 1 });
  });

  it("says nothing without costs or in another unit", () => {
    expect(breakEvenFor(corn, summarizeFarm(2026, [field("a", 10, { yieldPerAcre: 100 }, null)]))).toBeNull();
    expect(breakEvenFor(corn, summarizeFarm(2026, [field("a", 10, { yieldPerAcre: 4, yieldUnit: "ton" })]))).toBeNull();
  });
});

it("marks a daily price old after five days and a weekly one after ten", () => {
  const quote = { crop: "corn", sourceId: 2851, date: "2026-12-10", average: 4, low: 4, high: 4, change: null } as const;
  expect(isOld(quote, ohio, "2026-12-15")).toBe(false);
  expect(isOld(quote, ohio, "2026-12-16")).toBe(true);
  expect(isOld(quote, hayAuction, "2026-12-20")).toBe(false);
  expect(isOld(quote, hayAuction, "2026-12-21")).toBe(true);
});
