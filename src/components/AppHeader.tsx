import Link from "next/link";
import { Suspense } from "react";
import AccountMenu from "./auth/AccountMenu";
import NavTabs, { NavList } from "./NavTabs";

/** Shared header for signed-in pages: name, account, and tabs for each section. */
export default function AppHeader({ next }: { next: string }) {
  return (
    <header className="bg-[#1c2b22] text-stone-50">
      <div className="flex items-center justify-between gap-4 px-5 pt-3 pb-2">
        <Link href="/dashboard" className="font-semibold">
          Farmers for the Future
        </Link>
        <AccountMenu next={next} />
      </div>
      <div className="px-3">
        {/* The current path is request data, so the highlight streams in after the static shell. */}
        <Suspense fallback={<NavList path={null} />}>
          <NavTabs />
        </Suspense>
      </div>
    </header>
  );
}
