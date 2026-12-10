import { getDefaultFarmId } from "@/db/fields";
import { addLabor } from "@/db/records";
import { isUuid, notFound, parseBody } from "@/lib/api";
import { laborCreate } from "@/lib/records";

export async function POST(request: Request, ctx: RouteContext<"/api/seasons/[id]/labor">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, laborCreate);
  if ("error" in body) return body.error;
  const labor = await addLabor(await getDefaultFarmId(), id, body.data);
  return labor ? Response.json({ labor }, { status: 201 }) : notFound();
}
