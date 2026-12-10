import { describe, expect, it } from "vitest";
import { summarizeFarm, type FieldYear } from "./farmSummary";

const field = (name: string, acres: number, season: FieldYear["season"], land: number | null = 100): FieldYear => ({
  fieldId: name, fieldName: name, acres, landCostPerAcre: land, season,
});
const season = (crop: string, yieldPerAcre: number | null, price: number | null, seedPerAcre: number) => ({
  id: `${crop}-${seedPerAcre}`, crop, yieldPerAcre, pricePerUnit: price, yieldUnit: "bu",
  inputs: [{ category: "seed" as const, rate: 1, unitCost: seedPerAcre, acresApplied: 0 }],
  labor: [],
});

describe("summarizeFarm", () => {
  // acresApplied is filled per field below so seed cost is per acre.
  const items = [
    field("North 80", 80, { ...season("Corn", 200, 4.5, 120), inputs: [{ category: "seed", rate: 1, unitCost: 120, acresApplied: 80 }] }),
    field("Creek", 40, { ...season("Soybeans", 60, 10, 60), inputs: [{ category: "seed", rate: 1, unitCost: 60, acresApplied: 40 }] }),
    field("Home 40", 40, { ...season("Corn", null, 4.5, 110), inputs: [{ category: "seed", rate: 1, unitCost: 110, acresApplied: 40 }] }),
    field("Pasture", 20, null),
  ];
  const s = summarizeFarm(2026, items);

  it("works out each field's profit per acre", () => {
    const north = s.fields.find((f) => f.fieldName === "North 80")!;
    expect(north.revenuePerAcre).toBe(900);
    expect(north.costPerAcre).toBe(220);
    expect(north.profitPerAcre).toBe(680);
    expect(north.totalProfit).toBe(54400);
  });

  it("counts revenue only where yield and price are in, and profit as revenue minus all costs", () => {
    expect(s.totals.acresPlanted).toBe(160);
    expect(s.totals.acresWithResults).toBe(120);
    expect(s.totals.cost).toBe(80 * 220 + 40 * 160 + 40 * 210);
    expect(s.totals.revenue).toBe(80 * 900 + 40 * 600);
    expect(s.totals.profit).toBe(s.totals.revenue - s.totals.cost);
    expect(s.totals.profitPerAcre).toBe((80 * 900 + 40 * 600 - (80 * 220 + 40 * 160 + 40 * 210)) / 160);
    expect(s.fields.find((f) => f.fieldName === "Home 40")!.incomplete).toBe(true);
  });

  it("ranks fields by profit per acre, then incomplete, then unplanted", () => {
    expect(s.fields.map((f) => f.fieldName)).toEqual(["North 80", "Creek", "Home 40", "Pasture"]);
  });

  it("groups results by crop", () => {
    expect(s.byCrop.map((c) => [c.crop, c.acres, c.profitPerAcre])).toEqual([
      ["Corn", 80, 680],
      ["Soybeans", 40, 440],
    ]);
  });

  it("averages cost categories over planted acres", () => {
    expect(s.totals.costPerAcreByCategory.land).toBe(100);
    expect(s.totals.costPerAcreByCategory.seed).toBe((80 * 120 + 40 * 60 + 40 * 110) / 160);
  });

  it("handles a year with nothing planted", () => {
    const empty = summarizeFarm(2027, [field("A", 10, null)]);
    expect(empty.totals.profitPerAcre).toBeNull();
    expect(empty.byCrop).toEqual([]);
  });
});
