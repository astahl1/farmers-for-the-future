import { getDefaultFarmId } from "@/db/fields";
import { deleteLabor } from "@/db/records";
import { isUuid, notFound } from "@/lib/api";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/labor/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteLabor(await getDefaultFarmId(), id)) ? new Response(null, { status: 204 }) : notFound();
}
