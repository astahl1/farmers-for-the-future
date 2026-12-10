import { sessionFarmId } from "@/lib/auth/session";
import { addInput } from "@/db/records";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { inputCreate } from "@/lib/records";

export async function POST(request: Request, ctx: RouteContext<"/api/seasons/[id]/inputs">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, inputCreate);
  if ("error" in body) return body.error;
  const input = await addInput(farmId, id, body.data);
  return input ? Response.json({ input }, { status: 201 }) : notFound();
}
