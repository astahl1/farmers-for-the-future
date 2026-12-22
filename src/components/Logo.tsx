import { BRAND } from "@/lib/brand";

/** A sprout whose leaves point up and forward, over a plowed field. Keep in step with src/app/icon.svg. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M22.4 34V15h3.2v19z" className="fill-sage" />
      <path d="M24 26C13.5 26 8 20.5 8 11c10.5 0 16 5.5 16 15Z" className="fill-sage" />
      <path d="M24 20C24 10.5 29.5 4 41 4c0 10.5-6 16-17 16Z" className="fill-wheat" />
      <path d="M5 37.5C16 31 32 31 43 37.5M10 44c8.5-4.5 19.5-4.5 28 0" className="stroke-sage" fill="none" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

/** The logo for dark green backgrounds. */
export default function Logo() {
  return (
    <span className="flex items-center gap-2.5" role="img" aria-label={BRAND.name}>
      <LogoMark className="h-10 w-10 shrink-0" />
      <span aria-hidden="true" className="whitespace-nowrap leading-tight">
        <span className="block text-[1.0625rem] font-bold text-white">GROW FORWARD</span>
        <span className="block text-sm font-semibold text-sage">FARMING</span>
      </span>
    </span>
  );
}

/** The tagline, broken across lines only between its three sentences. */
export function Tagline() {
  return BRAND.tagline.split(/(?<=\.) /).map((sentence) => (
    <span key={sentence}>
      <span className="whitespace-nowrap">{sentence}</span>{" "}
    </span>
  ));
}
