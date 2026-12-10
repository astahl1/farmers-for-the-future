import { z } from "zod";
import { deleteField, getDefaultFarmId } from "@/db/fields";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/fields/[id]">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return Response.json({ error: "Not found." }, { status: 404 });
  const farmId = await getDefaultFarmId();
  const deleted = await deleteField(farmId, id);
  return deleted ? new Response(null, { status: 204 }) : Response.json({ error: "Not found." }, { status: 404 });
}
