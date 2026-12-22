import { fitWithin, MAX_PHOTO_BYTES, MAX_THUMB_BYTES } from "@/lib/inventory/inventory";

export interface NewPhoto {
  id: string;
  full: Blob;
  thumb: Blob;
  /** Object URL of the thumbnail, for the preview. */
  preview: string;
}

async function toJpeg(image: ImageBitmap, max: number, maxBytes: number): Promise<Blob> {
  const { width, height } = fitWithin(image.width, image.height, max);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  // See-through parts of a PNG would otherwise turn black.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  for (const quality of [0.82, 0.7, 0.55, 0.4, 0.25]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) return blob;
  }
  throw new Error("That photo is too detailed to save. Try another one.");
}

/**
 * Makes a phone photo small enough to send over a weak signal: 1600 px still
 * shows an ID plate clearly. Redrawing it also drops the location the phone stored in it.
 */
export async function shrinkPhoto(file: File): Promise<NewPhoto> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("That file can't be opened as a photo. Use a JPEG or PNG.");
  });
  try {
    const full = await toJpeg(image, 1600, MAX_PHOTO_BYTES);
    const thumb = await toJpeg(image, 480, MAX_THUMB_BYTES);
    return { id: crypto.randomUUID(), full, thumb, preview: URL.createObjectURL(thumb) };
  } finally {
    image.close();
  }
}

/** The form the inventory API takes. */
export function photoForm(photos: NewPhoto[], item?: unknown): FormData {
  const form = new FormData();
  if (item !== undefined) form.set("item", JSON.stringify(item));
  for (const p of photos) {
    form.append("photos", p.full, "photo.jpg");
    form.append("thumbs", p.thumb, "thumb.jpg");
  }
  return form;
}
