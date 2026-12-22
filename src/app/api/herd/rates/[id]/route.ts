import { deleteDairyRate } from "@/db/herd";
import { isUuid, notFound, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/herd/rates/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteDairyRate(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
