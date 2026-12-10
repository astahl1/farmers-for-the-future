import { sessionFarmId } from "@/lib/auth/session";
import { createSeason, DuplicateSeasonError } from "@/db/records";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { seasonCreate } from "@/lib/records";

export async function POST(request: Request, ctx: RouteContext<"/api/fields/[id]/seasons">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, seasonCreate);
  if ("error" in body) return body.error;
  try {
    const season = await createSeason(farmId, id, body.data);
    return season ? Response.json({ season }, { status: 201 }) : notFound();
  } catch (e) {
    if (e instanceof DuplicateSeasonError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
