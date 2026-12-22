"use client";

import Link from "next/link";
import { canApplyNow, ruledOut, sortPrograms, windowLabel, type GrantsData } from "@/lib/grants/programs";
import { useGet } from "../useGet";
import WindowBadge from "./WindowBadge";

const SHOWN = 5;

/** Dashboard widget: programs open now, nearest deadline first, without those the farm's records rule out. */
export default function GrantsWidget() {
  const { data, error } = useGet<GrantsData>("/api/grants");
  if (!data) return <p className={`text-sm ${error ? "text-red-800" : "text-stone-600"}`}>{error ?? "Loading grants…"}</p>;
  const { today, farm } = data;
  const open = sortPrograms(data.programs, today).filter((p) => canApplyNow(p, today) && !ruledOut(p, farm));
  return (
    <>
      {open.length === 0 ? (
        <p className="text-sm text-stone-600">No programs are open right now.</p>
      ) : (
        <ul className="divide-y divide-stone-200">
          {open.slice(0, SHOWN).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 text-sm">
              <span className="min-w-0 flex-1 basis-40">
                <span className="block break-words font-semibold">{p.name}</span>
                <span className="block text-stone-600">{p.agency}</span>
              </span>
              <WindowBadge {...windowLabel(p, today)} />
            </li>
          ))}
        </ul>
      )}
      <Link href="/grants" className="inline-flex min-h-11 items-center text-sm font-semibold text-green-900 underline">
        {open.length > SHOWN ? `See all ${open.length} open programs` : "See all grants"}
      </Link>
    </>
  );
}
