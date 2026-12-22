import type { ReactNode } from "react";

/**
 * "Take a photo" opens the camera on a phone; "Choose photos" opens the gallery.
 * They are separate because some Android phones offer only one of the two.
 */
export default function PhotoButtons({ onFiles, disabled, takeLabel = "Take a photo", main }: { onFiles: (files: File[]) => void; disabled?: boolean; takeLabel?: string; main?: boolean }) {
  const pick = (label: ReactNode, camera: boolean, style: string) => (
    <label
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 font-semibold focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-amber-400 ${style} ${disabled ? "pointer-events-none opacity-50" : ""}`}
    >
      {label}
      <input
        type="file"
        accept="image/*"
        multiple={!camera}
        capture={camera ? "environment" : undefined}
        disabled={disabled}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          // Cleared so picking the same photo again still counts as a change.
          e.target.value = "";
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
  const outline = "border border-stone-300 bg-white text-stone-800 hover:bg-stone-50";
  return (
    <>
      {pick(takeLabel, true, main ? "bg-green-800 text-white hover:bg-green-900" : outline)}
      {pick("Choose photos", false, outline)}
    </>
  );
}
