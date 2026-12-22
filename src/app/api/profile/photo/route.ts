import { deletePhoto, getPhoto, savePhoto } from "@/db/profile";
import { notFound, unauthorized } from "@/lib/api";
import { currentAccount } from "@/lib/auth/session";
import { isJpeg } from "@/lib/inventory/inventory";
import { PHOTO_MAX_BYTES } from "@/lib/profile";

/** The signed-in person's own picture. Its address carries a version (?v=), so browsers can keep it. */
export async function GET() {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const photo = await getPhoto(account.userId);
  if (!photo) return notFound();
  return new Response(new Uint8Array(photo), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, max-age=31536000, immutable",
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Saves the picture sent as the request body, already shrunk by the browser. */
export async function PUT(request: Request) {
  const account = await currentAccount();
  if (!account) return unauthorized();
  const tooBig = () => Response.json({ error: "That picture is too large." }, { status: 413 });
  if (Number(request.headers.get("content-length")) > PHOTO_MAX_BYTES) return tooBig();
  const image = Buffer.from(await request.arrayBuffer());
  if (image.length > PHOTO_MAX_BYTES) return tooBig();
  if (!isJpeg(image)) return Response.json({ error: "That picture can't be used. Try another one." }, { status: 400 });
  return Response.json({ photo: await savePhoto(account.userId, image) });
}

export async function DELETE() {
  const account = await currentAccount();
  if (!account) return unauthorized();
  await deletePhoto(account.userId);
  return new Response(null, { status: 204 });
}
