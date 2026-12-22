"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import FieldMap from "../FieldMap";
import FieldList from "./FieldList";

/** The Property page opens on the list of fields; ?view=map, or ?field=<id> for one field, opens the map. */
export default function Property() {
  const params = useSearchParams();
  if (params.get("view") !== "map" && !params.has("field")) return <FieldList />;
  return (
    // On wide screens the map fills what the header leaves of the window.
    <div data-map-view className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-stone-200 bg-white px-4 py-2 sm:px-6">
        <ViewSwitch view="map" />
      </div>
      <FieldMap />
    </div>
  );
}

const VIEWS = [
  { view: "list", label: "List", href: "/map" },
  { view: "map", label: "Map", href: "/map?view=map" },
] as const;

export function ViewSwitch({ view }: { view: "list" | "map" }) {
  return (
    <nav aria-label="Show fields as" className="grid w-48 grid-cols-2 gap-1 rounded-lg bg-stone-200 p-1">
      {VIEWS.map((v) => (
        <Link
          key={v.view}
          href={v.href}
          aria-current={v.view === view ? "page" : undefined}
          className={`flex min-h-11 items-center justify-center rounded-md text-sm font-semibold ${
            v.view === view ? "bg-white text-stone-900 shadow" : "text-stone-700 hover:text-stone-900"
          }`}
        >
          {v.label}
        </Link>
      ))}
    </nav>
  );
}
