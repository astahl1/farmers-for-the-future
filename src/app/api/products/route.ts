import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { listProducts } from "@/db/records";

export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  return Response.json({ products: await listProducts(farmId) });
}
