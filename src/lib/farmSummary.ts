import { seasonEconomics, type CostCategory, type InputLine, type LaborLine } from "./profit";

export interface FieldYear {
  fieldId: string;
  fieldName: string;
  acres: number;
  landCostPerAcre: number | null;
  /** Null when the field has no season for the year. */
  season: {
    id: string;
    crop: string;
    yieldPerAcre: number | null;
    pricePerUnit: number | null;
    yieldUnit: string;
    inputs: InputLine[];
    labor: LaborLine[];
  } | null;
}

export interface FieldRow {
  fieldId: string;
  fieldName: string;
  acres: number;
  seasonId: string | null;
  crop: string | null;
  yieldPerAcre: number | null;
  yieldUnit: string | null;
  revenuePerAcre: number | null;
  costPerAcre: number | null;
  profitPerAcre: number | null;
  totalProfit: number | null;
  /** True when yield or price is missing, so profit can't be counted yet. */
  incomplete: boolean;
}

export interface CropRow {
  crop: string;
  acres: number;
  fields: number;
  revenue: number;
  cost: number;
  profit: number;
  profitPerAcre: number;
}

export interface FarmSummary {
  year: number;
  fields: FieldRow[];
  byCrop: CropRow[];
  /**
   * Totals cover fields with a season. Profit is revenue minus all costs, so a
   * field still missing its yield or price lowers it until the yield is entered.
   */
  totals: {
    acresPlanted: number;
    acresWithResults: number;
    revenue: number;
    cost: number;
    profit: number;
    profitPerAcre: number | null;
    costPerAcreByCategory: Partial<Record<CostCategory, number>>;
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function summarizeFarm(year: number, items: FieldYear[]): FarmSummary {
  const fields: FieldRow[] = [];
  const crops = new Map<string, CropRow>();
  const costByCat: Partial<Record<CostCategory, number>> = {};
  let acresPlanted = 0;
  let acresWithResults = 0;
  let revenue = 0;
  let cost = 0;

  for (const f of items) {
    if (!f.season) {
      fields.push({
        fieldId: f.fieldId, fieldName: f.fieldName, acres: f.acres, seasonId: null, crop: null, yieldPerAcre: null,
        yieldUnit: null, revenuePerAcre: null, costPerAcre: null, profitPerAcre: null, totalProfit: null, incomplete: false,
      });
      continue;
    }
    const s = f.season;
    const e = seasonEconomics({
      acres: f.acres,
      yieldBuPerAcre: s.yieldPerAcre,
      pricePerBu: s.pricePerUnit,
      landCostPerAcre: f.landCostPerAcre,
      inputs: s.inputs,
      labor: s.labor,
    });
    acresPlanted += f.acres;
    cost += e.totalCost;
    for (const [cat, perAcre] of Object.entries(e.costPerAcreByCategory) as [CostCategory, number][])
      costByCat[cat] = (costByCat[cat] ?? 0) + perAcre * f.acres;

    const complete = e.totalProfit != null;
    if (complete) {
      acresWithResults += f.acres;
      revenue += e.revenuePerAcre! * f.acres;
      const c = crops.get(s.crop) ?? { crop: s.crop, acres: 0, fields: 0, revenue: 0, cost: 0, profit: 0, profitPerAcre: 0 };
      c.acres += f.acres;
      c.fields += 1;
      c.revenue += e.revenuePerAcre! * f.acres;
      c.cost += e.totalCost;
      c.profit += e.totalProfit!;
      crops.set(s.crop, c);
    }
    fields.push({
      fieldId: f.fieldId, fieldName: f.fieldName, acres: f.acres, seasonId: s.id, crop: s.crop,
      yieldPerAcre: s.yieldPerAcre, yieldUnit: s.yieldUnit, revenuePerAcre: e.revenuePerAcre,
      costPerAcre: e.totalCostPerAcre, profitPerAcre: e.profitPerAcre, totalProfit: e.totalProfit, incomplete: !complete,
    });
  }

  // Best fields first; fields without results after them; unplanted last.
  const rank = (r: FieldRow) => (r.profitPerAcre != null ? 0 : r.seasonId ? 1 : 2);
  fields.sort((a, b) => rank(a) - rank(b) || (b.profitPerAcre ?? 0) - (a.profitPerAcre ?? 0) || a.fieldName.localeCompare(b.fieldName));

  const costPerAcreByCategory: Partial<Record<CostCategory, number>> = {};
  for (const [cat, dollars] of Object.entries(costByCat) as [CostCategory, number][])
    costPerAcreByCategory[cat] = acresPlanted ? round2(dollars / acresPlanted) : 0;

  return {
    year,
    fields,
    byCrop: [...crops.values()]
      .map((c) => ({ ...c, revenue: round2(c.revenue), cost: round2(c.cost), profit: round2(c.profit), profitPerAcre: round2(c.profit / c.acres) }))
      .sort((a, b) => b.acres - a.acres),
    totals: {
      acresPlanted: round2(acresPlanted),
      acresWithResults: round2(acresWithResults),
      revenue: round2(revenue),
      cost: round2(cost),
      profit: round2(revenue - cost),
      profitPerAcre: acresPlanted ? round2((revenue - cost) / acresPlanted) : null,
      costPerAcreByCategory,
    },
  };
}
