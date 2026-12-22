import { farmFacts } from "@/db/grants";
import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { PROGRAMS } from "@/lib/grants/catalog";
import { newYorkToday, type GrantsData } from "@/lib/grants/programs";

/** GET /api/grants — the checked list of programs, and what the farm's records say about them. */
export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const data: GrantsData = { today: newYorkToday(), farm: await farmFacts(farmId), programs: PROGRAMS };
  return Response.json(data);
}
