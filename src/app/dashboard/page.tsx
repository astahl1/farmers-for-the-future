import type { Metadata } from "next";
import { Suspense } from "react";
import AppHeader from "@/components/AppHeader";
import Dashboard from "@/components/dashboard/Dashboard";
import { getDashboardWidgets } from "@/db/dashboard";
import { requireAccount } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/dashboard" />
      {/* Each person's choice of widgets is read on every request, so it streams in. */}
      <Suspense fallback={<p className="mx-auto w-full max-w-6xl px-6 py-6 text-stone-600">Loading your dashboard…</p>}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  const account = await requireAccount("/dashboard");
  return <Dashboard key={`${account.farmId} ${account.farmType}`} initialWidgets={await getDashboardWidgets(account)} farmType={account.farmType} />;
}
