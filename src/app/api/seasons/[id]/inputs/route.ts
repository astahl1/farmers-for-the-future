import { getDefaultFarmId } from "@/db/fields";
import { addInput } from "@/db/records";
import { isUuid, notFound, parseBody } from "@/lib/api";
import { inputCreate } from "@/lib/records";

export async function POST(request: Request, ctx: RouteContext<"/api/seasons/[id]/inputs">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, inputCreate);
  if ("error" in body) return body.error;
  const input = await addInput(await getDefaultFarmId(), id, body.data);
  return input ? Response.json({ input }, { status: 201 }) : notFound();
}
