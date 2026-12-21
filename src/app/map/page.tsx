import type { Metadata } from "next";
import AppHeader from "@/components/AppHeader";
import FieldMap from "@/components/FieldMap";

export const metadata: Metadata = { title: "Field map · Farmers for the Future" };

export default function MapPage() {
  return (
    <div className="flex h-dvh flex-col">
      <AppHeader next="/map" />
      <FieldMap />
    </div>
  );
}
