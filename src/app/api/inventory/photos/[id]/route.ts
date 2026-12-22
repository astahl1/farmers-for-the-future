import { equipmentPhoto } from "@/db/inventory";
import { isUuid, notFound, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";

/** GET /api/inventory/photos/:id — the photo as a JPEG; ?size=thumb for the small one. */
export async function GET(request: Request, ctx: RouteContext<"/api/inventory/photos/[id]">) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const { id } = await ctx.params;
  if (!isUuid(id)) return notFound();
  const jpeg = await equipmentPhoto(farmId, id, new URL(request.url).searchParams.get("size") === "thumb" ? "thumb" : "full");
  if (!jpeg) return notFound();
  return new Response(new Uint8Array(jpeg), {
    headers: {
      "Content-Type": "image/jpeg",
      "X-Content-Type-Options": "nosniff",
      // A photo never changes under its id. Private: only this farm's browser may keep it.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
