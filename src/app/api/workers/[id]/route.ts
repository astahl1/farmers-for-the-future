import { removeWorker } from "@/db/tasks";
import { isUuid, notFound, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";

/** Takes the worker off the list; their open tasks go back to unassigned. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/workers/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await removeWorker(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
