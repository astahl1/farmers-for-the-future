import { deleteField, getDefaultFarmId } from "@/db/fields";
import { getField, updateField } from "@/db/records";
import { isUuid, notFound, parseBody } from "@/lib/api";
import { fieldUpdate } from "@/lib/records";

export async function GET(_request: Request, ctx: RouteContext<"/api/fields/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const field = await getField(await getDefaultFarmId(), id);
  return field ? Response.json({ field }) : notFound();
}

export async function PATCH(request: Request, ctx: RouteContext<"/api/fields/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, fieldUpdate);
  if ("error" in body) return body.error;
  const field = await updateField(await getDefaultFarmId(), id, body.data);
  return field ? Response.json({ field }) : notFound();
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/fields/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const deleted = await deleteField(await getDefaultFarmId(), id);
  return deleted ? new Response(null, { status: 204 }) : notFound();
}
