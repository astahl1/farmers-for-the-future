import Link from "next/link";
import { Suspense } from "react";
import AccountMenu from "./auth/AccountMenu";
import Logo from "./Logo";
import NavTabs, { NavList } from "./NavTabs";

/** Shared header for signed-in pages: logo, the main sections, and account. */
export default function AppHeader({ next }: { next: string }) {
  return (
    <header className="flex min-h-16 shrink-0 items-center gap-3 bg-forest px-4 text-white sm:gap-6 sm:px-6">
      <Link href="/dashboard" className="min-w-0 lg:shrink-0">
        <Logo />
      </Link>
      {/* The current path is request data, so the highlight streams in after the static shell. */}
      <Suspense fallback={<NavList path={null} />}>
        <NavTabs />
      </Suspense>
      {/* Shrinks before the sections do, which shortens the farm's name. */}
      <div className="ml-auto shrink-0 lg:min-w-0 lg:shrink">
        <AccountMenu next={next} />
      </div>
    </header>
  );
}
