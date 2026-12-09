import type { Metadata } from "next";
import Link from "next/link";
import FieldMap from "@/components/FieldMap";

export const metadata: Metadata = { title: "Field map · Farmers for the Future" };

export default function MapPage() {
  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center justify-between bg-[#1c2b22] px-5 py-3 text-stone-50">
        <Link href="/" className="font-semibold">
          Farmers for the Future
        </Link>
        <span className="text-sm text-stone-300">Field map</span>
      </header>
      <FieldMap />
    </div>
  );
}
