/**
 * What kind of farm it is. The type decides which menu sections (NAV in
 * src/components/NavTabs.tsx) and dashboard widgets (src/lib/dashboard.ts) the
 * farm gets. Values are saved in the database, so don't rename them.
 */
export const FARM_TYPES = [
  { value: "field_crops", label: "Field crops" },
  { value: "dairy", label: "Dairy cows" },
  { value: "beef", label: "Beef cattle" },
  { value: "poultry", label: "Chickens and poultry" },
  { value: "hogs", label: "Hogs" },
  { value: "sheep_goats", label: "Sheep and goats" },
  { value: "produce", label: "Fruit and vegetables" },
  { value: "mixed", label: "Crops and animals" },
  { value: "other", label: "Other" },
] as const;

export type FarmType = (typeof FARM_TYPES)[number]["value"];

export const FARM_TYPE_VALUES = FARM_TYPES.map((t) => t.value) as [FarmType, ...FarmType[]];

export const farmTypeLabel = (type: FarmType) => FARM_TYPES.find((t) => t.value === type)!.label;

/** Farms that get the crop sections and widgets: field plans, planting and crop finances. */
export const CROP_FARMS: FarmType[] = ["field_crops", "produce", "mixed", "other"];

/** Farms that get the herd and milk section and widgets. */
export const MILK_FARMS: FarmType[] = ["dairy", "mixed"];

/** Whether a section or widget is for this type of farm; without `farmTypes` it is for all of them. */
export const suits = (item: { farmTypes?: readonly FarmType[] }, type: FarmType) => !item.farmTypes || item.farmTypes.includes(type);
