import { z } from "zod";

/**
 * Field plans: what is meant to happen on each field in a crop year, and what
 * it should cost. These are estimates and never feed the Finances numbers.
 */

export const FIELD_STATUSES = [
  { value: "planted", label: "Planted" },
  { value: "growing", label: "Growing" },
  { value: "harvest", label: "Harvest" },
  { value: "resting", label: "Resting" },
] as const;
export type FieldStatus = (typeof FIELD_STATUSES)[number]["value"];
export const statusLabel = (s: FieldStatus) => FIELD_STATUSES.find((x) => x.value === s)!.label;

export const SPRAY_CATEGORIES = [
  { value: "herbicide", label: "Herbicide" },
  { value: "fungicide", label: "Fungicide" },
  { value: "pesticide", label: "Insecticide / pesticide" },
  { value: "fertilizer", label: "Liquid fertilizer" },
  { value: "other_spray", label: "Other spray" },
] as const;
export type SprayCategory = (typeof SPRAY_CATEGORIES)[number]["value"];

export const SEED_UNITS = ["seeds", "lb"] as const;
export type SeedUnit = (typeof SEED_UNITS)[number];

/**
 * Starting points the farmer can change. Corn, soybean, wheat and alfalfa rates
 * follow Cornell's guidance (nrcca.cals.cornell.edu/crop/CA5/CA0523.php); oats
 * and barley are typical rates. Crops not listed start blank.
 */
export const SEED_DEFAULTS: Record<string, { rate: number; unit: SeedUnit; perBag: number }> = {
  Corn: { rate: 32_000, unit: "seeds", perBag: 80_000 },
  "Corn silage": { rate: 36_000, unit: "seeds", perBag: 80_000 },
  Soybeans: { rate: 160_000, unit: "seeds", perBag: 140_000 },
  Wheat: { rate: 120, unit: "lb", perBag: 50 },
  Oats: { rate: 80, unit: "lb", perBag: 50 },
  Barley: { rate: 96, unit: "lb", perBag: 50 },
  Alfalfa: { rate: 15, unit: "lb", perBag: 50 },
};

/** Form fields arrive as "" when empty; those and missing ones are stored as null. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === "" || v === undefined ? null : v), schema.nullable()).default(null);
const cost = optional(z.coerce.number("Costs must be numbers.").min(0, "Costs can't be negative.").max(1_000_000, "That cost is too large."));
const amount = (what: string) =>
  optional(z.coerce.number(`${what} must be a number.`).positive(`${what} must be more than 0.`).max(10_000_000, `${what} is too large.`));
const day = optional(z.iso.date("Use a date like 2027-05-01."));
const shortText = (max: number) => optional(z.string().trim().max(max));

export const planYear = z.coerce.number().int().min(1990).max(2100);

export const sprayInput = z.object({
  sprayOn: day,
  category: z.enum(SPRAY_CATEGORIES.map((c) => c.value) as [SprayCategory, ...SprayCategory[]]),
  productName: z.string().trim().min(1, "Name each spray product.").max(120),
  rate: amount("Spray rate"),
  unit: shortText(20),
  unitCost: cost,
  applicationCostPerAcre: cost,
  acres: amount("Spray acres"),
});

export const planInput = z.object({
  year: planYear,
  /** Null means the field rests that year. */
  crop: shortText(60),
  variety: shortText(80),
  plantingDate: day,
  plantingCostPerAcre: cost,
  seedRate: amount("Seeding rate"),
  seedUnit: z.enum(SEED_UNITS).default("seeds"),
  seedPerBag: amount("Bag size"),
  seedBagCost: cost,
  harvestDate: day,
  harvestCostPerAcre: cost,
  notes: shortText(2000),
  sprays: z.array(sprayInput).max(50, "A plan can have up to 50 sprays.").default([]),
});

export type SprayPlan = z.output<typeof sprayInput>;
export type FieldPlan = z.output<typeof planInput>;

const round2 = (n: number) => Math.round(n * 100) / 100;
const times = (a: number | null, b: number | null) => (a == null || b == null ? null : round2(a * b));

export interface SeedNeed {
  /** Total seed in the plan's seed unit. */
  amount: number;
  /** Whole bags to buy, or null when the bag size isn't known. */
  bags: number | null;
}

export function seedNeed(plan: FieldPlan, acres: number): SeedNeed | null {
  if (!plan.crop || plan.seedRate == null) return null;
  const total = round2(plan.seedRate * acres);
  // Shave off float noise so exactly 16 bags doesn't become 17.
  return { amount: total, bags: plan.seedPerBag == null ? null : Math.ceil(total / plan.seedPerBag - 1e-9) };
}

/** Product plus the cost of the pass; null until the product can be priced. */
export function sprayCost(s: SprayPlan, fieldAcres: number): number | null {
  if (s.rate == null || s.unitCost == null) return null;
  return round2((s.rate * s.unitCost + (s.applicationCostPerAcre ?? 0)) * (s.acres ?? fieldAcres));
}

export interface PlanCosts {
  seed: number | null;
  planting: number | null;
  /** In the same order as plan.sprays. */
  sprays: (number | null)[];
  /** Sum of the sprays priced so far; null when none are. */
  sprayTotal: number | null;
  harvest: number | null;
  /** Sum of everything estimated so far. */
  total: number;
  /** What still has no estimate, so the total reads low. */
  missing: string[];
}

export function planCosts(plan: FieldPlan, acres: number): PlanCosts {
  if (!plan.crop) return { seed: null, planting: null, sprays: [], sprayTotal: null, harvest: null, total: 0, missing: [] };
  const seed = times(seedNeed(plan, acres)?.bags ?? null, plan.seedBagCost);
  const planting = times(plan.plantingCostPerAcre, acres);
  const harvest = times(plan.harvestCostPerAcre, acres);
  const sprays = plan.sprays.map((s) => sprayCost(s, acres));
  const priced = sprays.filter((c) => c != null);
  const sprayTotal = priced.length ? round2(priced.reduce((a, b) => a + b, 0)) : null;

  const missing: string[] = [];
  if (seed == null) missing.push("seed");
  if (planting == null) missing.push("planting");
  if (priced.length < sprays.length) missing.push("sprays");
  if (harvest == null) missing.push("harvest");
  return { seed, planting, sprays, sprayTotal, harvest, total: round2((seed ?? 0) + (planting ?? 0) + (sprayTotal ?? 0) + (harvest ?? 0)), missing };
}

const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/**
 * A field's status from its recorded dates: planted for the first three weeks,
 * then growing, then harvest once the expected harvest date arrives, and resting
 * when nothing is in the ground. The farmer can override it.
 */
export function statusFromDates(
  today: string,
  seasons: { plantingDate: string | null; harvestDate: string | null; expectedHarvest: string | null }[],
): FieldStatus {
  const latest = seasons
    .filter((s) => s.plantingDate != null && s.plantingDate <= today)
    .sort((a, b) => b.plantingDate!.localeCompare(a.plantingDate!))[0];
  if (!latest) return "resting";
  if (latest.harvestDate && latest.harvestDate <= today) return "resting";
  const age = daysBetween(latest.plantingDate!, today);
  // A crop this old with no harvest recorded was almost certainly taken off.
  if (age > 400) return "resting";
  if (latest.expectedHarvest && latest.expectedHarvest <= today) return "harvest";
  return age <= 21 ? "planted" : "growing";
}

/** Today's date where the farms are (the pilot is New York only), not in UTC. */
export const farmToday = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

/** The crop year a farmer is planning on this date: next year's once fall arrives. */
export const planningYear = (today: string) => Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 9 ? 1 : 0);

export interface FieldPlanRow {
  fieldId: string;
  fieldName: string;
  acres: number;
  /** What to show: the farmer's choice, or the one worked out from dates. */
  status: FieldStatus;
  autoStatus: FieldStatus;
  /** True when the farmer picked the status. */
  statusSet: boolean;
  plan: FieldPlan | null;
}

export interface FarmPlans {
  year: number;
  years: number[];
  fields: FieldPlanRow[];
}
