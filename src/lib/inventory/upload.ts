import { isJpeg, MAX_PHOTO_BYTES, MAX_PHOTOS, MAX_THUMB_BYTES } from "./inventory";

export interface PhotoUpload {
  full: Buffer;
  thumb: Buffer;
}

const badRequest = (error: string) => ({ error: Response.json({ error }, { status: 400 }) });

async function jpegs(form: FormData, name: string, maxBytes: number): Promise<Buffer[] | null> {
  const files = form.getAll(name);
  const out: Buffer[] = [];
  for (const f of files) {
    if (typeof f === "string" || f.size > maxBytes) return null;
    const bytes = Buffer.from(await f.arrayBuffer());
    if (!isJpeg(bytes)) return null;
    out.push(bytes);
  }
  return out;
}

/** Reads a form with a JSON `item` and matching `photos` and `thumbs`; returns them or a 400 response. */
export async function parseUpload(request: Request): Promise<{ item: unknown; photos: PhotoUpload[] } | { error: Response }> {
  const form = await request.formData().catch(() => null);
  if (!form) return badRequest("Invalid request.");
  if (form.getAll("photos").length > MAX_PHOTOS) return badRequest(`Add up to ${MAX_PHOTOS} photos.`);
  const [full, thumbs] = [await jpegs(form, "photos", MAX_PHOTO_BYTES), await jpegs(form, "thumbs", MAX_THUMB_BYTES)];
  if (!full || !thumbs || full.length !== thumbs.length) return badRequest("That photo can't be used. Try another one.");
  let item: unknown = null;
  try {
    item = JSON.parse(String(form.get("item") ?? "null"));
  } catch {
    return badRequest("Invalid request.");
  }
  return { item, photos: full.map((f, i) => ({ full: f, thumb: thumbs[i] })) };
}
