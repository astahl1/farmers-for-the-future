import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import PlantingAlerts from "@/components/PlantingAlerts";

export const metadata: Metadata = { title: "Planting · Farmers for the Future" };

export default function PlantingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/planting" />
      <PlantingAlerts />
    </div>
  );
}
