import type { Metadata } from "next";
import Link from "next/link";
import AccountMenu from "@/components/auth/AccountMenu";
import FarmProfit from "@/components/FarmProfit";

export const metadata: Metadata = { title: "Farm profit · Farmers for the Future" };

export default function FarmPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <header className="flex items-center justify-between bg-[#1c2b22] px-5 py-3 text-stone-50">
        <Link href="/" className="font-semibold">
          Farmers for the Future
        </Link>
        <nav className="flex items-center gap-4 text-sm text-stone-300">
          <Link href="/map" className="hover:text-white">
            Field map
          </Link>
          <AccountMenu next="/farm" />
        </nav>
      </header>
      <FarmProfit />
    </div>
  );
}
