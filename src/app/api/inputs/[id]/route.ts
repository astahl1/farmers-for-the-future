import { sessionFarmId } from "@/lib/auth/session";
import { deleteInput } from "@/db/records";
import { isUuid, notFound, unauthorized } from "@/lib/api";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/inputs/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteInput(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
