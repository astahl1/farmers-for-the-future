import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import FarmProfit from "@/components/FarmProfit";

export const metadata: Metadata = { title: "Farm profit · Farmers for the Future" };

export default function FarmPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/farm" />
      <FarmProfit />
    </div>
  );
}
