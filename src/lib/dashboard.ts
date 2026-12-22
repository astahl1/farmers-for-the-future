import { z } from "zod";

export interface WidgetInfo {
  id: string;
  title: string;
  /** Shown in the picker, so people know what they are adding. */
  description: string;
  /** Takes the full width of the dashboard on larger screens. */
  wide?: boolean;
}

/**
 * Every widget people can put on their dashboard, in the order the picker shows
 * them. To add one, add an entry here and its component in
 * src/components/dashboard/widgets.tsx. Ids are saved in the database, so don't
 * rename them.
 */
export const WIDGETS = [
  { id: "farm-totals", title: "Season totals", description: "Acres planted, revenue, costs and net profit.", wide: true },
  { id: "weather", title: "Weather forecast", description: "Today and the next two weeks: temperature, rain, wind and soil temperature.", wide: true },
  { id: "field-plans", title: "Fields and plans", description: "Every field's status, planned crop, seed, sprays and dates, with estimated costs.", wide: true },
  { id: "planting", title: "When to plant", description: "Which fields are ready to plant, and which should wait." },
  { id: "tasks-to-assign", title: "Tasks to assign", description: "Jobs without a worker, most pressing first." },
  { id: "grants", title: "Grant deadlines", description: "Grants and cost share open now, nearest deadline first." },
  { id: "records-to-finish", title: "Records to finish", description: "Fields missing a season, a yield or a price." },
  { id: "field-profit", title: "Profit by field", description: "Your fields ranked by profit per acre." },
  { id: "crop-profit", title: "Profit by crop", description: "How each crop compares, per acre and in total." },
  { id: "costs", title: "Costs per planted acre", description: "Where the money goes: seed, fertilizer, sprays, labor and land." },
  { id: "herd", title: "Herd size", description: "Milking cows, dry cows, heifers and calves." },
  { id: "milk", title: "Milk production", description: "Milk per day and per cow, with the last 30 days.", wide: true },
  { id: "milk-quality", title: "Milk quality", description: "Latest butterfat, protein and somatic cell count." },
] as const satisfies readonly WidgetInfo[];

export type WidgetId = (typeof WIDGETS)[number]["id"];

const IDS = WIDGETS.map((w) => w.id) as [WidgetId, ...WidgetId[]];

/** What a new account sees until it saves its own choice. */
export const DEFAULT_WIDGETS: WidgetId[] = ["farm-totals", "field-plans", "weather", "tasks-to-assign", "planting", "grants", "records-to-finish"];

export const widgetInfo = (id: WidgetId): WidgetInfo => WIDGETS.find((w) => w.id === id)!;

export const dashboardUpdate = z.object({
  widgets: z
    .array(z.enum(IDS, "That widget doesn't exist."))
    .refine((ids) => new Set(ids).size === ids.length, "Each widget can only be added once."),
});

/** Saved ids that still exist, so removing a widget from the app can't break a saved dashboard. */
export const knownWidgets = (saved: string[]): WidgetId[] =>
  [...new Set(saved)].filter((id): id is WidgetId => (IDS as string[]).includes(id));

/** Move the widget at `index` one place earlier (-1) or later (1). */
export function moveWidget(ids: WidgetId[], index: number, by: -1 | 1): WidgetId[] {
  const to = index + by;
  if (index < 0 || index >= ids.length || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}
