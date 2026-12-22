import { deleteEquipment, InventoryLimitError, updateEquipment } from "@/db/inventory";
import { isUuid, notFound, parseData, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { equipmentUpdate } from "@/lib/inventory/inventory";
import { parseUpload } from "@/lib/inventory/upload";

/** PUT /api/inventory/:id — like POST /api/inventory; `item` can also list `removePhotoIds`. */
export async function PUT(request: Request, ctx: RouteContext<"/api/inventory/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const upload = await parseUpload(request);
  if ("error" in upload) return upload.error;
  const item = parseData(upload.item, equipmentUpdate);
  if ("error" in item) return item.error;
  const { removePhotoIds, ...input } = item.data;
  try {
    const equipment = await updateEquipment(farmId, id, input, removePhotoIds, upload.photos);
    return equipment ? Response.json({ equipment }) : notFound();
  } catch (e) {
    if (e instanceof InventoryLimitError) return Response.json({ error: e.message }, { status: 400 });
    throw e;
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/inventory/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  return (await deleteEquipment(farmId, id)) ? new Response(null, { status: 204 }) : notFound();
}
