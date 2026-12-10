import { getDefaultFarmId } from "@/db/fields";
import { listProducts } from "@/db/records";

export async function GET() {
  return Response.json({ products: await listProducts(await getDefaultFarmId()) });
}
