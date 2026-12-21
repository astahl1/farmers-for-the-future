import { deleteTask, UnknownReferenceError, updateTask } from "@/db/tasks";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { taskUpdate } from "@/lib/tasks";

export async function PATCH(request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, taskUpdate);
  if ("error" in body) return body.error;
  try {
    const task = await updateTask(farmId, id, body.data);
    return task ? Response.json({ task }) : notFound();
  } catch (e) {
    if (e instanceof UnknownReferenceError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteTask(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
