import { z } from "zod";
import { CATEGORY_VALUES } from "./inventory";

/** The details a photo can fill in. */
export const READ_FIELDS = ["name", "category", "make", "model", "year", "serialNumber", "hours"] as const;
export type ReadField = (typeof READ_FIELDS)[number];

/** What the photo-reading service answers. Null means it couldn't tell. */
export const photoReading = z.object({
  isEquipment: z.boolean().describe("False if the photos show no farm equipment, vehicle or tool."),
  name: z.string().nullable().describe("What a farmer would call it in a list, e.g. 'Grain cart' or 'John Deere 6150R tractor'."),
  category: z.enum(CATEGORY_VALUES).nullable(),
  make: z.string().nullable().describe("Manufacturer, e.g. 'John Deere'."),
  model: z.string().nullable().describe("Model name or number, e.g. '6150R'."),
  year: z.number().int().nullable().describe("Model year, only if printed on the machine or its plate."),
  serialNumber: z.string().nullable().describe("Serial number, PIN or VIN exactly as printed. Never complete missing characters."),
  hours: z.number().nullable().describe("Reading of the hour meter, only if it is visible."),
  unsure: z.array(z.enum(READ_FIELDS)).describe("The filled-in fields that are a judgement from the machine's looks or hard to read."),
});
export type PhotoReading = z.infer<typeof photoReading>;

/** The form's text for each field a photo can fill in. */
export type ReadValues = Record<ReadField, string>;

/**
 * Puts a reading into the form. Anything the farmer typed (`touched`) stays, and
 * a detail the photos don't show leaves the field as it was. `check` lists the
 * filled-in fields worth a second look.
 */
export function applyReading<T extends ReadValues>(form: T, reading: PhotoReading, touched: ReadonlySet<string>): { form: T; filled: ReadField[]; check: ReadField[] } {
  const next = { ...form };
  const filled = READ_FIELDS.filter((f) => !touched.has(f) && reading[f] !== null && String(reading[f]).trim() !== "");
  for (const f of filled) next[f] = String(reading[f]).trim() as T[typeof f];
  return { form: next, filled, check: filled.filter((f) => reading.unsure.includes(f)) };
}
