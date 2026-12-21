import type { Metadata } from "next";
import { Suspense } from "react";
import AppHeader from "@/components/AppHeader";
import FieldPlans from "@/components/plans/FieldPlans";

export const metadata: Metadata = { title: "Field plans · Farmers for the Future" };

export default function PlansPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/plans" />
      <Suspense fallback={<p className="mx-auto w-full max-w-6xl px-6 py-6 text-stone-600">Loading…</p>}>
        <FieldPlans />
      </Suspense>
    </div>
  );
}
