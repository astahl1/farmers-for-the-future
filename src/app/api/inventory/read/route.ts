import { countPhotoRead, InventoryLimitError } from "@/db/inventory";
import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { canReadPhotos, PhotoReadError, readPhotos } from "@/lib/inventory/readPhotos";
import { parseUpload } from "@/lib/inventory/upload";

export const maxDuration = 150;

/** POST /api/inventory/read — what the equipment in the photos is. Nothing is saved. */
export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  if (!canReadPhotos()) return Response.json({ error: "Photo reading isn't turned on yet." }, { status: 503 });
  const upload = await parseUpload(request);
  if ("error" in upload) return upload.error;
  if (!upload.photos.length) return Response.json({ error: "Add a photo first." }, { status: 400 });
  try {
    await countPhotoRead(farmId);
    return Response.json({ reading: await readPhotos(upload.photos.map((p) => p.full)) });
  } catch (e) {
    if (e instanceof InventoryLimitError) return Response.json({ error: e.message }, { status: 429 });
    if (e instanceof PhotoReadError) return Response.json({ error: e.message }, { status: 502 });
    throw e;
  }
}
