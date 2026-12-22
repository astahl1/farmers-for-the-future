import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import HerdBoard from "@/components/herd/HerdBoard";

export const metadata: Metadata = { title: "Herd and milk" };

export default function HerdPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-stone-100">
      <AppHeader next="/herd" />
      <HerdBoard />
    </div>
  );
}
