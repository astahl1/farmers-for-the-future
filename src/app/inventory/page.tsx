import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import EquipmentInventory from "@/components/inventory/EquipmentInventory";

export const metadata: Metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/inventory" />
      <EquipmentInventory />
    </div>
  );
}
