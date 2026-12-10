import { sessionFarmId } from "@/lib/auth/session";
import { addLabor } from "@/db/records";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { laborCreate } from "@/lib/records";

export async function POST(request: Request, ctx: RouteContext<"/api/seasons/[id]/labor">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, laborCreate);
  if ("error" in body) return body.error;
  const labor = await addLabor(farmId, id, body.data);
  return labor ? Response.json({ labor }, { status: 201 }) : notFound();
}
