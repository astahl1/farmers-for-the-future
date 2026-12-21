import { deletePlan, savePlan } from "@/db/plans";
import { isUuid, notFound, parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { planInput, planYear } from "@/lib/plans";

/** Saves the field's whole plan for body.year, sprays included. */
export async function PUT(request: Request, ctx: RouteContext<"/api/fields/[id]/plan">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const body = await parseBody(request, planInput);
  if ("error" in body) return body.error;
  return (await savePlan(farmId, id, body.data)) ? Response.json({ plan: body.data }) : notFound();
}

/** DELETE /api/fields/:id/plan?year=2027 */
export async function DELETE(request: Request, ctx: RouteContext<"/api/fields/[id]/plan">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  const year = planYear.safeParse(new URL(request.url).searchParams.get("year"));
  if (!isUuid(id) || !year.success) return notFound();
  return (await deletePlan(farmId, id, year.data)) ? new Response(null, { status: 204 }) : notFound();
}
