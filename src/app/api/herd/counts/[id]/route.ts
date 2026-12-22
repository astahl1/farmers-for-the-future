import { deleteHerdCount } from "@/db/herd";
import { isUuid, notFound, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/herd/counts/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteHerdCount(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
