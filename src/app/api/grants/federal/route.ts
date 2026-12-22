import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { federalGrants, GrantsGovError } from "@/lib/grants/federal";
import { newYorkToday } from "@/lib/grants/programs";

/** GET /api/grants/federal — open agriculture grants from Grants.gov. */
export async function GET() {
  if (!(await sessionFarmId())) return unauthorized();
  try {
    return Response.json(await federalGrants(newYorkToday()));
  } catch (e) {
    if (e instanceof GrantsGovError) return Response.json({ error: e.message }, { status: 502 });
    throw e;
  }
}
