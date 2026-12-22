import { removeWorker, updateWorker } from "@/db/tasks";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { workerSave } from "@/lib/tasks";

/** Saves the whole worker form: contact details and certifications. */
export async function PUT(request: Request, ctx: RouteContext<"/api/workers/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, workerSave);
  if ("error" in body) return body.error;
  const worker = await updateWorker(farmId, id, body.data);
  return worker ? Response.json({ worker }) : notFound();
}

/** Takes the worker off the list; their open tasks go back to unassigned. */
export async function DELETE(_request: Request, ctx: RouteContext<"/api/workers/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await removeWorker(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
