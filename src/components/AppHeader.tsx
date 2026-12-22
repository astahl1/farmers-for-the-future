import Link from "next/link";
import { Suspense } from "react";
import AccountMenu from "./auth/AccountMenu";
import { requireAccount } from "@/lib/auth/session";
import Logo from "./Logo";
import NavTabs, { NavList } from "./NavTabs";

/** Shared header for signed-in pages: logo, the main sections, and account. */
export default function AppHeader({ next }: { next: string }) {
  return (
    <header className="flex min-h-16 shrink-0 items-center gap-3 bg-forest px-4 text-white sm:gap-6 sm:px-6">
      <Link href="/dashboard" className="min-w-0 lg:shrink-0">
        <Logo />
      </Link>
      {/* The path and farm are request data, so the highlight and the farm type's own sections stream in after the static shell. */}
      <Suspense fallback={<NavList path={null} farmType={null} />}>
        <Sections next={next} />
      </Suspense>
      {/* Shrinks before the sections do, which shortens the farm's name. */}
      <div className="ml-auto shrink-0 lg:min-w-0 lg:shrink">
        <AccountMenu next={next} />
      </div>
    </header>
  );
}

async function Sections({ next }: { next: string }) {
  return <NavTabs farmType={(await requireAccount(next)).farmType} />;
}
