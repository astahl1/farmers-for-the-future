import Link from "next/link";

/** The Privacy and Terms links for the bottom of a page. The color comes from around it. */
export default function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Legal" className={`flex gap-6 ${className}`}>
      <Link href="/privacy" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
        Privacy
      </Link>
      <Link href="/terms" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">
        Terms
      </Link>
    </nav>
  );
}
