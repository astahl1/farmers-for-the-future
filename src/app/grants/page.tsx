import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import GrantFinder from "@/components/grants/GrantFinder";

export const metadata: Metadata = { title: "Grants" };

export default function GrantsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/grants" />
      <GrantFinder />
    </div>
  );
}
