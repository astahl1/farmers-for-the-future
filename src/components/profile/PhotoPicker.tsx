"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { PHOTO_SIZE } from "@/lib/profile";
import { send } from "../records/format";
import Avatar from "./Avatar";

/** Crops the middle square of a picture and shrinks it, so a phone photo of several MB uploads as a few KB. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file couldn't be opened as a picture. Try a JPEG or PNG.");
  });
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  const ctx = canvas.getContext("2d")!;
  // JPEG has no transparency; a see-through logo would otherwise turn black.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("That picture couldn't be prepared. Try another."))), "image/jpeg", 0.85),
  );
}

/** Adds, changes or removes the profile picture. It saves right away, apart from the form. */
export default function PhotoPicker({ name, photo }: { name: string; photo: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState(photo);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    try {
      setCurrent(await work());
      // The header shows the picture too.
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const upload = (file: File) =>
    run(async () => {
      const res = await fetch("/api/profile/photo", { method: "PUT", body: await shrink(file) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? `Upload failed (${res.status}).`);
      return data.photo;
    });

  const remove = () =>
    run(async () => {
      await send("/api/profile/photo", "DELETE");
      return null;
    });

  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} photo={current} className="h-20 w-20 text-2xl" />
      <div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          aria-label="Profile picture"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Clear it, so choosing the same file again still counts as a change.
            e.target.value = "";
            if (file) upload(file);
          }}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="min-h-11 rounded-lg border border-stone-300 px-4 font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50">
            {busy ? "Saving…" : current ? "Change picture" : "Add a picture"}
          </button>
          {current && (
            <button type="button" disabled={busy} onClick={remove} className="min-h-11 px-2 text-sm text-stone-600 hover:text-red-800 disabled:opacity-50">
              Remove
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-stone-600">You, your farm or your logo. It saves right away.</p>
        {error && (
          <p role="alert" className="mt-1 text-sm text-red-800">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
