import { sessionFarmId } from "@/lib/auth/session";
import { deleteSeason, getSeason, updateSeason } from "@/db/records";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { seasonUpdate } from "@/lib/records";

export async function GET(_request: Request, ctx: RouteContext<"/api/seasons/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const season = await getSeason(farmId, id);
  return season ? Response.json({ season }) : notFound();
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/seasons/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, seasonUpdate);
  if ("error" in body) return body.error;
  const season = await updateSeason(farmId, id, body.data);
  return season ? Response.json({ season }) : notFound();
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/seasons/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteSeason(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
