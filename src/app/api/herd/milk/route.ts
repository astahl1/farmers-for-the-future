import { MilkOverlapError, saveMilk } from "@/db/herd";
import { parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { milkSave } from "@/lib/herd";

export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const body = await parseBody(request, milkSave);
  if ("error" in body) return body.error;
  try {
    await saveMilk(farmId, body.data);
    return new Response(null, { status: 204 });
  } catch (e) {
    if (e instanceof MilkOverlapError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
