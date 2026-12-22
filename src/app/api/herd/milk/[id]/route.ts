import { deleteMilk, MilkOverlapError, saveMilk } from "@/db/herd";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { milkSave } from "@/lib/herd";

export async function PUT(request: Request, ctx: RouteContext<"/api/herd/milk/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, milkSave);
  if ("error" in body) return body.error;
  try {
    return (await saveMilk(farmId, body.data, id)) ? new Response(null, { status: 204 }) : notFound();
  } catch (e) {
    if (e instanceof MilkOverlapError) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/herd/milk/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteMilk(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
