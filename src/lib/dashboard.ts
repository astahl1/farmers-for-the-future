import { z } from "zod";
import { CROP_FARMS, MILK_FARMS, suits, type FarmType } from "./farmTypes";

export interface WidgetInfo {
  id: string;
  title: string;
  /** Shown in the picker, so people know what they are adding. */
  description: string;
  /** Takes the full width of the dashboard on larger screens. */
  wide?: boolean;
  /** Only these types of farm can use it. Leave it out for all of them. */
  farmTypes?: readonly FarmType[];
}

/**
 * Every widget people can put on their dashboard, in the order the picker shows
 * them. To add one, add an entry here and its component in
 * src/components/dashboard/widgets.tsx. Ids are saved in the database, so don't
 * rename them.
 */
export const WIDGETS = [
  { id: "farm-totals", title: "Season totals", description: "Acres planted, revenue, costs and net profit.", wide: true, farmTypes: CROP_FARMS },
  { id: "weather", title: "Weather forecast", description: "Today and the next two weeks: temperature, rain, wind and soil temperature.", wide: true },
  { id: "crop-prices", title: "Commodity prices", description: "What crops, milk, eggs and livestock sell for, and what fertilizer and diesel cost. Pick the ones you want.", wide: true },
  { id: "field-plans", title: "Fields and plans", description: "Every field's status, planned crop, seed, sprays and dates, with estimated costs.", wide: true, farmTypes: CROP_FARMS },
  { id: "planting", title: "When to plant", description: "Which fields are ready to plant, and which should wait.", farmTypes: CROP_FARMS },
  { id: "tasks-to-assign", title: "Tasks to assign", description: "Jobs without a worker, most pressing first." },
  { id: "grants", title: "Grant deadlines", description: "Grants and cost share open now, nearest deadline first." },
  { id: "records-to-finish", title: "Records to finish", description: "Fields missing a season, a yield or a price.", farmTypes: CROP_FARMS },
  { id: "field-profit", title: "Profit by field", description: "Your fields ranked by profit per acre.", farmTypes: CROP_FARMS },
  { id: "crop-profit", title: "Profit by crop", description: "How each crop compares, per acre and in total.", farmTypes: CROP_FARMS },
  { id: "costs", title: "Costs per planted acre", description: "Where the money goes: seed, fertilizer, sprays, labor and land.", farmTypes: CROP_FARMS },
  { id: "herd", title: "Herd size", description: "Milking cows, dry cows, heifers and calves.", farmTypes: MILK_FARMS },
  { id: "milk", title: "Milk production", description: "Milk per day and per cow, with the last 30 days.", wide: true, farmTypes: MILK_FARMS },
  { id: "milk-quality", title: "Milk quality", description: "Latest butterfat, protein and somatic cell count.", farmTypes: MILK_FARMS },
  { id: "milk-income", title: "Milk income less feed", description: "What each milking cow earns over her feed.", farmTypes: MILK_FARMS },
] as const satisfies readonly WidgetInfo[];

export type WidgetId = (typeof WIDGETS)[number]["id"];

const IDS = WIDGETS.map((w) => w.id) as [WidgetId, ...WidgetId[]];

/** What a new farm shows until someone saves their own choice; each farm gets the ones that suit its type. */
const DEFAULTS: WidgetId[] = ["herd", "milk-income", "milk", "milk-quality", "farm-totals", "crop-prices", "field-plans", "weather", "tasks-to-assign", "planting", "grants", "records-to-finish"];

export const widgetInfo = (id: WidgetId): WidgetInfo => WIDGETS.find((w) => w.id === id)!;

/** The widgets a type of farm can choose from. */
export const widgetsFor = (type: FarmType) => WIDGETS.filter((w: WidgetInfo) => suits(w, type));

export const defaultWidgets = (type: FarmType): WidgetId[] => DEFAULTS.filter((id) => suits(widgetInfo(id), type));

export const dashboardUpdate = z.object({
  widgets: z
    .array(z.enum(IDS, "That widget doesn't exist."))
    .refine((ids) => new Set(ids).size === ids.length, "Each widget can only be added once."),
});

/** Saved ids that still exist and suit the farm, so removing a widget or changing the farm's type can't break a saved dashboard. */
export const knownWidgets = (saved: string[], type: FarmType): WidgetId[] =>
  [...new Set(saved)].filter((id): id is WidgetId => widgetsFor(type).some((w) => w.id === id));

/** Move the widget at `index` one place earlier (-1) or later (1). */
export function moveWidget(ids: WidgetId[], index: number, by: -1 | 1): WidgetId[] {
  const to = index + by;
  if (index < 0 || index >= ids.length || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
