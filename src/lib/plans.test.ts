import { describe, expect, it } from "vitest";
import { planCosts, planInput, planningYear, seedNeed, statusFromDates } from "./plans";

const corn = planInput.parse({
  year: 2027, crop: "Corn", plantingDate: "2027-05-05", plantingCostPerAcre: "20", seedRate: 32000, seedPerBag: 80000,
  seedBagCost: 250, harvestDate: "2027-10-20", harvestCostPerAcre: 35,
  sprays: [
    { category: "herbicide", productName: "Pre-emerge", sprayOn: "2027-05-08", rate: 2, unit: "qt", unitCost: 12, applicationCostPerAcre: 8 },
    { category: "fungicide", productName: "Fungicide", rate: 10, unit: "fl oz", unitCost: 1.5, acres: 20 },
  ],
});

describe("plan costs", () => {
  it("rounds seed up to whole bags", () => {
    expect(seedNeed(corn, 39)).toEqual({ amount: 1_248_000, bags: 16 });
    expect(seedNeed(corn, 40)?.bags).toBe(16); // exactly 16, no extra bag
  });

  it("prices every part of the plan", () => {
    const c = planCosts(corn, 40);
    expect(c).toMatchObject({ seed: 4000, planting: 800, sprays: [1280, 300], sprayTotal: 1580, harvest: 1400, total: 7780, missing: [] });
  });

  it("reports unpriced parts instead of counting them as $0", () => {
    const p = planInput.parse({ ...corn, seedBagCost: "", harvestCostPerAcre: null, sprays: [{ category: "herbicide", productName: "Burndown" }] });
    const c = planCosts(p, 40);
    expect(c).toMatchObject({ seed: null, sprays: [null], sprayTotal: null, total: 800 });
    expect(c.missing).toEqual(["seed", "sprays", "harvest"]);
  });

  it("accepts a real $0 cost", () => {
    const p = planInput.parse({ ...corn, plantingCostPerAcre: "0" });
    expect(planCosts(p, 40).missing).toEqual([]);
  });

  it("costs nothing to rest a field", () => {
    expect(planCosts(planInput.parse({ year: 2027, crop: "" }), 40)).toMatchObject({ total: 0, missing: [] });
  });
});

describe("plan validation", () => {
  it.each([
    [{ plantingDate: "2027-02-31" }],
    [{ seedBagCost: -1 }],
    [{ seedRate: "lots" }],
    [{ sprays: [{ category: "herbicide", productName: " " }] }],
  ])("rejects %o", (bad) => {
    expect(planInput.safeParse({ year: 2027, crop: "Corn", ...bad }).success).toBe(false);
  });
});

it("explains what is wrong with a number", () => {
  const r = planInput.safeParse({ year: 2027, crop: "Corn", seedRate: "lots" });
  expect(r.error?.issues[0].message).toBe("Seeding rate must be a number.");
});

describe("status from dates", () => {
  const s = (plantingDate: string | null, harvestDate: string | null = null, expectedHarvest: string | null = null) => ({ plantingDate, harvestDate, expectedHarvest });
  it.each([
    ["resting", "2027-05-01", []],
    ["resting", "2027-05-01", [s("2027-05-10")]],
    ["planted", "2027-05-20", [s("2027-05-10")]],
    ["growing", "2027-07-01", [s("2027-05-10", null, "2027-10-15")]],
    ["harvest", "2027-10-15", [s("2027-05-10", null, "2027-10-15")]],
    ["resting", "2027-11-01", [s("2027-05-10", "2027-10-20", "2027-10-15")]],
    ["planted", "2027-10-25", [s("2027-05-10", "2027-10-01"), s("2027-10-20")]],
    ["resting", "2029-05-01", [s("2027-05-10")]],
  ] as const)("is %s on %s", (want, today, seasons) => {
    expect(statusFromDates(today, [...seasons])).toBe(want);
  });

  it("plans next year from September", () => {
    expect(planningYear("2026-08-31")).toBe(2026);
    expect(planningYear("2026-12-21")).toBe(2027);
  });
});
