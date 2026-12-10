import type { Metadata } from "next";
import Link from "next/link";
import AccountMenu from "@/components/auth/AccountMenu";
import FieldMap from "@/components/FieldMap";

export const metadata: Metadata = { title: "Field map · Farmers for the Future" };

export default function MapPage() {
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-[#1c2b22] px-5 py-3 text-stone-50">
        <Link href="/" className="font-semibold">
          Farmers for the Future
        </Link>
        <nav className="flex items-center gap-4 whitespace-nowrap text-sm text-stone-300">
          <Link href="/farm" className="hover:text-white">
            Farm profit
          </Link>
          <Link href="/planting" className="hover:text-white">
            Planting
          </Link>
          <AccountMenu next="/map" />
        </nav>
      </header>
      <FieldMap />
    </div>
  );
}
