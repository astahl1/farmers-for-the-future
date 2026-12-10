import { describe, expect, it } from "vitest";
import { defaultYieldUnit, inputCreate, laborCreate, seasonUpdate } from "./records";

describe("record validation", () => {
  it("accepts form strings for numbers and blanks for cleared values", () => {
    const r = seasonUpdate.parse({ yieldPerAcre: "182", pricePerUnit: "", plantingDate: "2026-05-08" });
    expect(r.yieldPerAcre).toBe(182);
    expect(r.pricePerUnit).toBeNull();
  });

  it("rejects a malformed date", () => {
    expect(seasonUpdate.safeParse({ plantingDate: "5/8/26" }).success).toBe(false);
  });

  it("requires a positive rate and acres on an input", () => {
    const base = { category: "fertilizer", productName: "Potash", rate: "150", unit: "lb", unitCost: "0.38", acresApplied: "80" };
    expect(inputCreate.parse(base).rate).toBe(150);
    expect(inputCreate.safeParse({ ...base, rate: "0" }).success).toBe(false);
    expect(inputCreate.safeParse({ ...base, category: "magic" }).success).toBe(false);
  });

  it("defaults labor hours and costs to zero", () => {
    expect(laborCreate.parse({ operation: "Harvest", customCost: "2400" })).toMatchObject({ hours: 0, hourlyRate: 0, customCost: 2400 });
  });

  it("uses tons for hay and bushels for grain", () => {
    expect(defaultYieldUnit("Hay")).toBe("ton");
    expect(defaultYieldUnit("Corn")).toBe("bu");
    expect(defaultYieldUnit("Sorghum")).toBe("bu");
  });
});
