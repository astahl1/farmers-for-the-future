"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import type { FarmSummary } from "@/lib/profile";
import { switchFarm } from "./switchFarm";

const item = "flex min-h-12 w-full items-center gap-3 px-4 text-left font-semibold hover:bg-stone-50 disabled:opacity-50";

/** For accounts with several farms: the farm being shown, opening a menu to switch or go to the profile. */
export default function FarmMenu({ farms, current, avatar }: { farms: FarmSummary[]; current: string; avatar: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const name = farms.find((f) => f.id === current)?.name;

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (farmId: string) => {
    if (farmId === current) return setOpen(false);
    setBusy(true);
    setError(null);
    switchFarm(farmId).catch((e: Error) => {
      setError(e.message);
      setBusy(false);
    });
  };

  return (
    <div ref={root} className="relative min-w-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="farm-menu"
        aria-label={`${name}: switch farm or open the farm profile`}
        onClick={() => setOpen(!open)}
        className="flex min-h-11 max-w-full items-center gap-2 rounded-lg px-1 text-sage hover:bg-white/10 hover:text-white"
      >
        {avatar}
        <span className="max-w-20 truncate sm:max-w-40 lg:hidden xl:inline">{name}</span>
        <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m2 4 4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div id="farm-menu" className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-stone-200 bg-white text-base text-stone-800 shadow-lg">
          <ul aria-label="Your farms" className="max-h-72 overflow-y-auto py-1">
            {farms.map((f) => (
              <li key={f.id}>
                <button type="button" disabled={busy} aria-current={f.id === current ? "true" : undefined} onClick={() => choose(f.id)} className={item}>
                  <span className="w-4 shrink-0 text-green-800" aria-hidden="true">
                    {f.id === current && "✓"}
                  </span>
                  <span className="truncate">{f.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="px-4 pb-2 text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="border-t border-stone-200 py-1">
            <Link href="/profile" onClick={() => setOpen(false)} className={item}>
              Farm profile
            </Link>
            {/* On phones the farm's name takes the header's Sign out space. */}
            <form action={signOut} className="sm:hidden">
              <button type="submit" className={item}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
