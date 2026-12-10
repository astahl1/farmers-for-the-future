import { z } from "zod";

export const parcelQuery = z.object({
  state: z.string().trim().length(2, "Pick a state.").transform((s) => s.toUpperCase()),
  county: z.string().trim().min(1, "Pick a county.").max(60),
  municipality: z.string().trim().max(60).optional(),
  apn: z.string().trim().min(1, "Enter a tax map ID.").max(60),
});
