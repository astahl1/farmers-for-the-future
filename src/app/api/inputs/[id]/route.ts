import { getDefaultFarmId } from "@/db/fields";
import { deleteInput } from "@/db/records";
import { isUuid, notFound } from "@/lib/api";

export async function DELETE(_request: Request, ctx: RouteContext<"/api/inputs/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteInput(await getDefaultFarmId(), id)) ? new Response(null, { status: 204 }) : notFound();
}
