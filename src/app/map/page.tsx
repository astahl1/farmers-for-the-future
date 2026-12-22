import type { Metadata } from "next";
import { Suspense } from "react";
import AppHeader from "@/components/AppHeader";
import Property from "@/components/property/Property";

export const metadata: Metadata = { title: "Property" };

export default function PropertyPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100 lg:has-data-map-view:h-dvh">
      <AppHeader next="/map" />
      {/* The address picks the list or the map, and it isn't known in the static shell. */}
      <Suspense fallback={<p className="mx-auto w-full max-w-6xl px-6 py-6 text-stone-600">Loading…</p>}>
        <Property />
      </Suspense>
    </div>
  );
}
