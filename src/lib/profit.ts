/**
 * Field economics for one season: cost per acre by category, revenue,
 * profit and break-even. Pure functions so they are easy to test and
 * reuse on the server and in the browser.
 */

export type InputCategory =
  | "seed"
  | "fertilizer"
  | "herbicide"
  | "pesticide"
  | "fungicide"
  | "other_spray"
  | "custom_work"
  | "other";

export type CostCategory = InputCategory | "labor" | "land";

export interface InputLine {
  category: InputCategory;
  /** Units applied per acre, e.g. 180 lb N/ac. */
  rate: number;
  /** Dollars per unit. */
  unitCost: number;
  /** Acres this application covered (may be less than the field). */
  acresApplied: number;
}

export interface LaborLine {
  hours: number;
  hourlyRate: number;
  /** Flat custom-hire charge for the whole job, dollars. */
  customCost?: number;
}

export interface SeasonInput {
  /** Field tillable acres. */
  acres: number;
  yieldBuPerAcre?: number | null;
  pricePerBu?: number | null;
  /** Cash rent, or taxes plus interest on owned land, $ per acre. */
  landCostPerAcre?: number | null;
  inputs: InputLine[];
  labor: LaborLine[];
}

export interface SeasonEconomics {
  costPerAcreByCategory: Partial<Record<CostCategory, number>>;
  totalCostPerAcre: number;
  totalCost: number;
  revenuePerAcre: number | null;
  profitPerAcre: number | null;
  totalProfit: number | null;
  /** Price per bushel needed to cover costs at this yield. */
  breakEvenPrice: number | null;
  /** Yield needed to cover costs at this price. */
  breakEvenYield: number | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function seasonEconomics(s: SeasonInput): SeasonEconomics {
  if (!(s.acres > 0)) throw new Error("A field needs more than 0 acres.");

  const totals: Partial<Record<CostCategory, number>> = {};
  const add = (cat: CostCategory, dollars: number) => {
    totals[cat] = (totals[cat] ?? 0) + dollars;
  };

  for (const line of s.inputs) add(line.category, line.rate * line.unitCost * line.acresApplied);
  for (const line of s.labor) add("labor", line.hours * line.hourlyRate + (line.customCost ?? 0));
  if (s.landCostPerAcre) add("land", s.landCostPerAcre * s.acres);

  const costPerAcreByCategory: Partial<Record<CostCategory, number>> = {};
  let totalCost = 0;
  for (const [cat, dollars] of Object.entries(totals) as [CostCategory, number][]) {
    costPerAcreByCategory[cat] = round2(dollars / s.acres);
    totalCost += dollars;
  }
  const totalCostPerAcre = totalCost / s.acres;

  const hasYield = s.yieldBuPerAcre != null && s.yieldBuPerAcre > 0;
  const hasPrice = s.pricePerBu != null && s.pricePerBu > 0;
  const revenuePerAcre = hasYield && hasPrice ? s.yieldBuPerAcre! * s.pricePerBu! : null;
  const profitPerAcre = revenuePerAcre == null ? null : revenuePerAcre - totalCostPerAcre;

  return {
    costPerAcreByCategory,
    totalCostPerAcre: round2(totalCostPerAcre),
    totalCost: round2(totalCost),
    revenuePerAcre: revenuePerAcre == null ? null : round2(revenuePerAcre),
    profitPerAcre: profitPerAcre == null ? null : round2(profitPerAcre),
    totalProfit: profitPerAcre == null ? null : round2(profitPerAcre * s.acres),
    breakEvenPrice: hasYield ? round2(totalCostPerAcre / s.yieldBuPerAcre!) : null,
    breakEvenYield: hasPrice ? round2(totalCostPerAcre / s.pricePerBu!) : null,
  };
}
