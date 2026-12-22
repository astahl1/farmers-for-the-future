import { herdData } from "@/db/herd";
import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";

/** GET /api/herd — the farm's herd counts and milk records, newest first. */
export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  return Response.json(await herdData(farmId));
}
