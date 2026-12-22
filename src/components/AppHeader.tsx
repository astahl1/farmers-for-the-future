import Link from "next/link";
import { Suspense } from "react";
import AccountMenu from "./auth/AccountMenu";
import { requireAccount } from "@/lib/auth/session";
import Logo from "./Logo";
import NavTabs, { NavList } from "./NavTabs";

/** Shared header for signed-in pages: logo and account, with the main sections in a row of their own below. */
export default function AppHeader({ next }: { next: string }) {
  return (
    <header className="shrink-0 bg-forest text-white">
      <div className="flex min-h-16 items-center gap-3 px-4 sm:gap-6 sm:px-6 lg:min-h-20">
        <Link href="/dashboard" className="min-w-0 max-sm:pr-2 lg:shrink-0">
          <Logo className="w-60 lg:w-80" />
        </Link>
        {/* Shrinks before the logo does, which shortens the farm's name. */}
        <div className="ml-auto shrink-0 lg:min-w-0 lg:shrink">
          <AccountMenu next={next} />
        </div>
      </div>
      {/* The path and farm are request data, so the highlight and the farm type's own sections stream in after the static shell. */}
      <Suspense fallback={<NavList path={null} farmType={null} />}>
        <Sections next={next} />
      </Suspense>
    </header>
  );
}

async function Sections({ next }: { next: string }) {
  return <NavTabs farmType={(await requireAccount(next)).farmType} />;
}
