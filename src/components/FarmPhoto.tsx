import Image from "next/image";
import farm from "@/assets/farm.jpg";

/**
 * Three fields at sunset, behind the headline on the welcome and sign-in pages:
 * a drone spraying corn, a tractor mowing hay, and a robot in the beans. Made with
 * Canva's AI image generator, then retouched; the welcome page says it is AI.
 */
export default function FarmPhoto({ sizes, className }: { sizes: string; className?: string }) {
  return (
    <Image
      src={farm}
      alt=""
      fill
      preload
      placeholder="blur"
      // Paint as soon as it loads; decoding in the background left a blank gap after the blur.
      decoding="sync"
      sizes={sizes}
      className={`object-cover ${className ?? ""}`}
    />
  );
}
