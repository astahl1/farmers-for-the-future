import type { Metadata } from "next";
import { Suspense } from "react";
import AppHeader from "@/components/AppHeader";
import CropManagement from "@/components/plans/CropManagement";

export const metadata: Metadata = { title: "Crop Management" };

export default function CropsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/crops" />
      <Suspense fallback={<p className="mx-auto w-full max-w-6xl px-6 py-6 text-stone-600">Loading…</p>}>
        <CropManagement />
      </Suspense>
    </div>
  );
}
