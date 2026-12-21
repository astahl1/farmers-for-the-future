import { z } from "zod";

/** Crops offered in the season form; "Other" lets the farmer type any crop. */
export const CROPS = [
  { name: "Corn", unit: "bu" },
  { name: "Corn silage", unit: "ton" },
  { name: "Soybeans", unit: "bu" },
  { name: "Wheat", unit: "bu" },
  { name: "Oats", unit: "bu" },
  { name: "Barley", unit: "bu" },
  { name: "Hay", unit: "ton" },
  { name: "Alfalfa", unit: "ton" },
] as const;

export const defaultYieldUnit = (crop: string) => CROPS.find((c) => c.name === crop)?.unit ?? "bu";

export const INPUT_CATEGORIES = [
  { value: "seed", label: "Seed" },
  { value: "fertilizer", label: "Fertilizer" },
  { value: "herbicide", label: "Herbicide" },
  { value: "pesticide", label: "Insecticide / pesticide" },
  { value: "fungicide", label: "Fungicide" },
  { value: "other_spray", label: "Other spray" },
  { value: "custom_work", label: "Custom work" },
  { value: "other", label: "Other" },
] as const;

export type InputCategoryValue = (typeof INPUT_CATEGORIES)[number]["value"];

export const categoryLabel = (v: string) => INPUT_CATEGORIES.find((c) => c.value === v)?.label ?? v;

export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-05-01.")
  .nullable()
  .optional();
const money = z.coerce.number().min(0).max(1_000_000);
const optionalMoney = z.union([z.null(), z.literal(""), money]).optional().transform((v) => (v === "" ? null : v));

export const seasonCreate = z.object({
  year: z.coerce.number().int().min(1990).max(2100),
  crop: z.string().trim().min(1, "Pick a crop.").max(60),
});

export const seasonUpdate = z.object({
  crop: z.string().trim().min(1).max(60).optional(),
  variety: z.string().trim().max(80).nullable().optional(),
  plantingDate: isoDate,
  harvestDate: isoDate,
  yieldPerAcre: optionalMoney,
  pricePerUnit: optionalMoney,
  yieldUnit: z.enum(["bu", "ton", "cwt", "lb"]).optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const inputCreate = z.object({
  appliedOn: isoDate,
  category: z.enum(INPUT_CATEGORIES.map((c) => c.value) as [InputCategoryValue, ...InputCategoryValue[]]),
  productName: z.string().trim().min(1, "Name the product or job.").max(120),
  rate: z.coerce.number().positive("Rate must be more than 0.").max(1_000_000),
  unit: z.string().trim().min(1, "Give a unit, e.g. lb or gal.").max(20),
  unitCost: money,
  acresApplied: z.coerce.number().positive("Acres must be more than 0.").max(100_000),
});

export const laborCreate = z.object({
  performedOn: isoDate,
  operation: z.string().trim().min(1, "Name the job, e.g. Planting.").max(80),
  hours: money.default(0),
  hourlyRate: money.default(0),
  customCost: money.default(0),
});

export const fieldUpdate = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  landCostPerAcre: optionalMoney,
  /** Null goes back to working the status out from the recorded dates. */
  status: z.enum(["planted", "growing", "harvest", "resting"]).nullable().optional(),
});

/** Shapes the API returns. Numbers are plain numbers, dates ISO strings. */
export interface SeasonSummary {
  id: string;
  year: number;
  crop: string;
}

export interface InputRow {
  id: string;
  appliedOn: string | null;
  category: InputCategoryValue;
  productName: string;
  rate: number;
  unit: string;
  unitCost: number;
  acresApplied: number;
}

export interface LaborRow {
  id: string;
  performedOn: string | null;
  operation: string;
  hours: number;
  hourlyRate: number;
  customCost: number;
}

export interface SeasonDetail extends SeasonSummary {
  fieldId: string;
  variety: string | null;
  plantingDate: string | null;
  harvestDate: string | null;
  yieldPerAcre: number | null;
  pricePerUnit: number | null;
  yieldUnit: string;
  notes: string | null;
  inputs: InputRow[];
  labor: LaborRow[];
}

export interface FieldDetail {
  id: string;
  name: string;
  acres: number;
  landCostPerAcre: number | null;
  seasons: SeasonSummary[];
}

export interface ProductRow {
  id: string;
  name: string;
  category: InputCategoryValue;
  unit: string;
  unitCost: number | null;
}
