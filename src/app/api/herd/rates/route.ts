import { saveDairyRate } from "@/db/herd";
import { parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { dairyRateSave } from "@/lib/herd";

/** POST /api/herd/rates — save the milk price and feed cost from a day on, replacing ones already saved for that day. */
export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const body = await parseBody(request, dairyRateSave);
  if ("error" in body) return body.error;
  await saveDairyRate(farmId, body.data);
  return new Response(null, { status: 204 });
}
