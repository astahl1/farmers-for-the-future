import type { Metadata } from "next";
import { Suspense } from "react";
import AppHeader from "@/components/AppHeader";
import FieldMap from "@/components/FieldMap";

export const metadata: Metadata = { title: "Field map" };

export default function MapPage() {
  return (
    <div className="flex flex-col lg:h-dvh">
      <AppHeader next="/map" />
      {/* The map reads ?field= from the address, which isn't known in the static shell. */}
      <Suspense fallback={<p className="px-6 py-6 text-stone-600">Loading map…</p>}>
        <FieldMap />
      </Suspense>
    </div>
  );
}
