import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { z } from "zod";
import { farmSummary, farmYears } from "@/db/farmSummary";

const yearParam = z.coerce.number().int().min(1990).max(2100);

/** GET /api/farm/summary?year=2026 — every field's results for one crop year. Defaults to the latest year with data. */
export async function GET(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const years = await farmYears(farmId);
  const asked = new URL(request.url).searchParams.get("year");
  const parsed = asked == null ? null : yearParam.safeParse(asked);
  if (parsed && !parsed.success) return Response.json({ error: "Pick a year between 1990 and 2100." }, { status: 400 });
  const year = parsed?.data ?? years[0] ?? new Date().getFullYear();
  return Response.json({ years, summary: await farmSummary(farmId, year) });
}
