import { z } from "zod";
import { email } from "./auth/schemas";
import { FARM_TYPE_VALUES, type FarmType } from "./farmTypes";
import { blankToNull, phone } from "./tasks";

export const STATES =
  "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");

const farmName = z.string().trim().min(1, "Enter your farm's name.").max(80);
const farmType = z.enum(FARM_TYPE_VALUES, "Choose a farm type from the list.");

/** Another farm for the same account. The rest of its details are filled in on the profile page. */
export const farmCreate = z.object({ name: farmName, type: farmType });
export const farmSelect = z.object({ farmId: z.uuid() });

export interface FarmSummary {
  id: string;
  name: string;
  type: FarmType;
}

const optional = (max: number) => z.preprocess(blankToNull, z.string().trim().max(max).nullable());

/** The whole profile form: the account's owner and one of its farms. Saving replaces everything; blank optional fields are cleared. */
export const profileSave = z.object({
  ownerName: z.string().trim().min(1, "Enter your name.").max(80),
  email,
  /** Needed only when the email changes, because it is what the person signs in with. */
  currentPassword: z.string().max(200).optional(),
  /** The farm the form was opened for, which another tab may have switched away from since. */
  farmId: z.uuid(),
  farmName,
  farmType,
  legalName: optional(120),
  phone,
  street: optional(120),
  street2: optional(120),
  city: optional(80),
  county: optional(80),
  state: z.preprocess(blankToNull, z.enum(STATES, "Choose a state from the list.").nullable()),
  zip: z.preprocess(blankToNull, z.string().trim().regex(/^\d{5}(-\d{4})?$/, "Enter a 5-digit ZIP code.").nullable()),
});

export type ProfileSave = z.infer<typeof profileSave>;
export type Profile = Omit<ProfileSave, "currentPassword">;

/** Pictures are cropped to a square this many pixels wide before upload. */
export const PHOTO_SIZE = 256;
export const PHOTO_MAX_BYTES = 200_000;

/** "Sam Taylor" as "ST", "Sam" as "S": shown until there is a picture. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map((w) => [...w][0] ?? "").join("").toUpperCase();
}
