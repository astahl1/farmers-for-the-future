import { createEquipment, InventoryLimitError, listEquipment } from "@/db/inventory";
import { parseData, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { equipmentInput, type Inventory } from "@/lib/inventory/inventory";
import { canReadPhotos } from "@/lib/inventory/readPhotos";
import { parseUpload } from "@/lib/inventory/upload";

/** GET /api/inventory — the farm's equipment, and whether photos can be read. */
export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  return Response.json({ equipment: await listEquipment(farmId), canReadPhotos: canReadPhotos() } satisfies Inventory);
}

/** POST /api/inventory — a form with the details as JSON in `item`, plus `photos` and `thumbs`. */
export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const upload = await parseUpload(request);
  if ("error" in upload) return upload.error;
  const item = parseData(upload.item, equipmentInput);
  if ("error" in item) return item.error;
  try {
    return Response.json({ equipment: await createEquipment(farmId, item.data, upload.photos) }, { status: 201 });
  } catch (e) {
    if (e instanceof InventoryLimitError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
