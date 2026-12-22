import Image from "next/image";
import harvest from "@/assets/harvest.jpg";

/**
 * A combine cutting wheat at sunset, behind the headline on the welcome and
 * sign-in pages. Made with Canva's AI image generator; the welcome page says so.
 */
export default function HarvestPhoto({ sizes, className }: { sizes: string; className?: string }) {
  return (
    <Image
      src={harvest}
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
