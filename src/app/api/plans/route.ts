import { farmPlans } from "@/db/plans";
import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { planYear } from "@/lib/plans";

/** GET /api/plans?year=2027 — every field's status and plan. Defaults to the crop year being planned now. */
export async function GET(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const asked = new URL(request.url).searchParams.get("year");
  const parsed = asked == null ? null : planYear.safeParse(asked);
  if (parsed && !parsed.success) return Response.json({ error: "Pick a year between 1990 and 2100." }, { status: 400 });
  return Response.json(await farmPlans(farmId, parsed?.data));
}
