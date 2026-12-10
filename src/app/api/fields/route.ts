import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { z } from "zod";
import { createField, listFields } from "@/db/fields";
import { polygonGeometry } from "@/lib/geo";

export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  return Response.json({ fields: await listFields(farmId) });
}

const newField = z.object({
  name: z.string().trim().min(1, "Give the field a name.").max(80),
  geometry: polygonGeometry,
});

export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const parsed = newField.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid field." }, { status: 400 });
  }
  const field = await createField(farmId, parsed.data.name, parsed.data.geometry);
  return Response.json({ field }, { status: 201 });
}
