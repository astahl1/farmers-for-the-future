"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export const NAV = [
  { href: "/dashboard", label: "Dashboard", match: ["/dashboard"] },
  { href: "/map", label: "Field map", match: ["/map"] },
  { href: "/plans", label: "Field plans", match: ["/plans"] },
  { href: "/farm", label: "Farm profit", match: ["/farm", "/fields"] },
  { href: "/planting", label: "Planting", match: ["/planting"] },
  { href: "/tasks", label: "Tasks", match: ["/tasks"] },
];

/** The app's main sections, with the current one highlighted. */
export default function NavTabs() {
  return <NavList path={usePathname()} />;
}

/** The tabs for a given path; with no path (while loading), none is highlighted. */
export function NavList({ path }: { path: string | null }) {
  return (
    <nav aria-label="Main" className="flex gap-1 overflow-x-auto">
      {NAV.map((item) => {
        const active = !!path && item.match.some((m) => path === m || path.startsWith(`${m}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-11 items-center whitespace-nowrap rounded-t-lg px-4 text-sm font-semibold sm:text-base ${
              active ? "bg-stone-100 text-[#1c2b22]" : "text-stone-200 hover:bg-white/10 hover:text-white"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
