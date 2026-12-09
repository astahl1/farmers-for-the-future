import { describe, expect, it } from "vitest";
import { seasonEconomics } from "./profit";

describe("seasonEconomics", () => {
  const corn = {
    acres: 80,
    yieldBuPerAcre: 200,
    pricePerBu: 4.5,
    landCostPerAcre: 250,
    inputs: [
      { category: "seed" as const, rate: 0.4, unitCost: 300, acresApplied: 80 }, // $120/ac
      { category: "fertilizer" as const, rate: 180, unitCost: 0.6, acresApplied: 80 }, // $108/ac
      { category: "herbicide" as const, rate: 1, unitCost: 40, acresApplied: 40 }, // half the field: $20/ac
    ],
    labor: [
      { hours: 100, hourlyRate: 25 }, // $31.25/ac
      { hours: 0, hourlyRate: 0, customCost: 2400 }, // custom harvest $30/ac
    ],
  };

  it("adds up cost per acre by category", () => {
    const r = seasonEconomics(corn);
    expect(r.costPerAcreByCategory).toEqual({
      seed: 120,
      fertilizer: 108,
      herbicide: 20,
      labor: 61.25,
      land: 250,
    });
    expect(r.totalCostPerAcre).toBe(559.25);
    expect(r.totalCost).toBe(44740);
  });

  it("computes revenue, profit and break-even", () => {
    const r = seasonEconomics(corn);
    expect(r.revenuePerAcre).toBe(900);
    expect(r.profitPerAcre).toBe(340.75);
    expect(r.totalProfit).toBe(27260);
    expect(r.breakEvenPrice).toBe(2.8);
    expect(r.breakEvenYield).toBe(124.28);
  });

  it("leaves revenue and profit empty until yield and price are known", () => {
    const r = seasonEconomics({ ...corn, yieldBuPerAcre: null, pricePerBu: 4.5 });
    expect(r.revenuePerAcre).toBeNull();
    expect(r.profitPerAcre).toBeNull();
    expect(r.breakEvenPrice).toBeNull();
    expect(r.breakEvenYield).toBe(124.28);
  });

  it("handles a season with no costs logged yet", () => {
    const r = seasonEconomics({ acres: 10, inputs: [], labor: [] });
    expect(r.totalCostPerAcre).toBe(0);
    expect(r.costPerAcreByCategory).toEqual({});
  });

  it("rejects a field with no acres", () => {
    expect(() => seasonEconomics({ acres: 0, inputs: [], labor: [] })).toThrow();
  });
});
