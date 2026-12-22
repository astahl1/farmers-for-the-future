import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { cropPrices } from "@/lib/prices/usda";

/** GET /api/prices — the latest crop prices from USDA Market News, each with its report and date. */
export async function GET() {
  if (!(await sessionFarmId())) return unauthorized();
  return Response.json(await cropPrices());
}
