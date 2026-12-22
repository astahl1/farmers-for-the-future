import { saveHerdCount } from "@/db/herd";
import { parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { herdCountSave } from "@/lib/herd";

/** POST /api/herd/counts — save the count for a day, replacing one already saved for it. */
export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const body = await parseBody(request, herdCountSave);
  if ("error" in body) return body.error;
  await saveHerdCount(farmId, body.data);
  return new Response(null, { status: 204 });
}
