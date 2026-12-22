import { z } from "zod";

/** Saved in the database by value, so labels can change but values can't. */
export const CATEGORIES = [
  { value: "tractor", label: "Tractor" },
  { value: "combine", label: "Combine or harvester" },
  { value: "header", label: "Header" },
  { value: "planter", label: "Planter or drill" },
  { value: "tillage", label: "Tillage" },
  { value: "sprayer", label: "Sprayer" },
  { value: "spreader", label: "Spreader" },
  { value: "hay", label: "Hay and forage" },
  { value: "wagon", label: "Wagon, cart or trailer" },
  { value: "loader", label: "Loader or skid steer" },
  { value: "truck", label: "Truck or utility vehicle" },
  { value: "attachment", label: "Attachment" },
  { value: "irrigation", label: "Irrigation or pump" },
  { value: "tool", label: "Tool or shop equipment" },
  { value: "other", label: "Other" },
] as const;
export type Category = (typeof CATEGORIES)[number]["value"];
export const CATEGORY_VALUES = CATEGORIES.map((c) => c.value) as [Category, ...Category[]];
export const categoryLabel = (v: string) => CATEGORIES.find((c) => c.value === v)?.label ?? "Other";

export const STATUSES = [
  { value: "working", label: "Working" },
  { value: "repair", label: "Needs repair" },
  { value: "idle", label: "Not in use" },
] as const;
export type Status = (typeof STATUSES)[number]["value"];

/** Photos per piece of equipment, for example the machine and its ID plate. */
export const MAX_PHOTOS = 4;
/** The most one farm can list. */
export const MAX_EQUIPMENT = 500;
/** Four photos and their thumbnails have to fit in one 4.5 MB request, Vercel's limit. */
export const MAX_PHOTO_BYTES = 950_000;
export const MAX_THUMB_BYTES = 100_000;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => v || null);
const number = (schema: z.ZodNumber) => schema.nullable().optional().transform((v) => v ?? null);

/** The whole form is saved each time, both for new equipment and for changes. */
export const equipmentInput = z.object({
  name: z.string().trim().min(1, "Give it a name.").max(120),
  category: z.enum(CATEGORY_VALUES, "Pick a type."),
  status: z.enum(STATUSES.map((s) => s.value) as [Status, ...Status[]]).default("working"),
  make: text(80),
  model: text(80),
  year: number(z.number("Enter the year as four digits.").int().min(1880, "Check the year.").max(2100, "Check the year.")),
  serialNumber: text(80),
  hours: number(z.number("Enter the hours as a number.").min(0).max(10_000_000)),
  value: number(z.number("Enter the value as a number.").min(0).max(1_000_000_000)),
  notes: text(2000),
});
export type EquipmentInput = z.infer<typeof equipmentInput>;

export const equipmentUpdate = equipmentInput.extend({
  removePhotoIds: z.array(z.uuid()).max(MAX_PHOTOS).default([]),
});

export interface EquipmentRow extends EquipmentInput {
  id: string;
  createdAt: string;
  /** In order; the first is the main photo. */
  photoIds: string[];
}

export interface Inventory {
  equipment: EquipmentRow[];
  /** False until the site has a key for the photo-reading service. */
  canReadPhotos: boolean;
}

export const photoUrl = (id: string, size: "thumb" | "full" = "full") => `/api/inventory/photos/${id}${size === "thumb" ? "?size=thumb" : ""}`;

/** "2014 John Deere 6150R", from whichever parts are known. */
export const machineLabel = (e: Pick<EquipmentRow, "year" | "make" | "model">) => [e.year, e.make, e.model].filter(Boolean).join(" ");

/** Equipment matching every word typed, in any of its text, and the chosen category. */
export function filterEquipment<T extends EquipmentInput>(list: T[], search: string, category: Category | ""): T[] {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((e) => {
    if (category && e.category !== category) return false;
    const haystack = [e.name, categoryLabel(e.category), e.year, e.make, e.model, e.serialNumber, e.notes].join(" ").toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

/** Width and height that fit inside a square of `max`, never enlarged. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export const isJpeg = (b: Uint8Array) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
