"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** `short` is the label under the icon on phones. Icons are 24×24 line drawings. */
export const NAV = [
  { href: "/dashboard", label: "Dashboard", short: "Home", match: ["/dashboard"], icon: "M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z" },
  { href: "/map", label: "Field map", short: "Map", match: ["/map"], icon: "M4 6.5 9.5 4l5 2.5L20 4v13.5L14.5 20l-5-2.5L4 20zM9.5 4v13.5M14.5 6.5V20" },
  { href: "/plans", label: "Field plans", short: "Plans", match: ["/plans"], icon: "M6 4h12v16H6zM9 9h6M9 12.5h6M9 16h3.5" },
  { href: "/farm", label: "Farm finances", short: "Finances", match: ["/farm", "/fields"], icon: "M4 20h16M6.5 20v-6M12 20V10M17.5 20V5" },
  { href: "/planting", label: "Planting", short: "Planting", match: ["/planting"], icon: "M12 20v-9M12 14c-5 0-7-2.5-7-7 5 0 7 2.5 7 7ZM12 11c0-4.5 2.5-7 7-7 0 4.5-2.5 7-7 7ZM5 20h14" },
  { href: "/tasks", label: "Workforce", short: "Work", match: ["/tasks"], icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-4 2.5-6 6.5-6 1.5 0 2.8.3 3.8.9M14.5 17.5l2.2 2.2 4.8-5.2" },
  { href: "/inventory", label: "Inventory", short: "Inventory", match: ["/inventory"], icon: "M4 7h4l1.5-2.5h5L16 7h4v12H4zM12 9.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z" },
  { href: "/grants", label: "Grants", short: "Grants", match: ["/grants"], icon: "M12 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM9 13l-1.5 7 4.5-2.5 4.5 2.5L15 13" },
];

/** The app's main sections, with the current one highlighted. */
export default function NavTabs() {
  return <NavList path={usePathname()} />;
}

/**
 * The sections for a given path; with no path (while loading), none is highlighted.
 * Wide screens show them in the header. Phones and tablets show all of them in a
 * bar along the bottom, in thumb's reach.
 */
export function NavList({ path }: { path: string | null }) {
  return (
    <nav
      aria-label="Main"
      data-bottom-nav
      className="fixed inset-x-0 bottom-0 z-40 grid auto-cols-fr grid-flow-col border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] lg:static lg:flex lg:gap-1 lg:self-stretch lg:border-0 lg:bg-transparent lg:pb-0"
    >
      {NAV.map((item) => {
        const active = !!path && item.match.some((m) => path === m || path.startsWith(`${m}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            aria-current={active ? "page" : undefined}
            className={`flex h-16 flex-col items-center justify-center gap-0.5 whitespace-nowrap border-t-3 text-xs font-semibold lg:h-auto lg:border-t-0 lg:border-b-3 lg:px-2 xl:px-3 lg:pt-[3px] lg:text-[0.9375rem] ${
              active
                ? "border-green-800 text-green-900 lg:border-wheat lg:text-white"
                : "border-transparent text-stone-600 lg:text-sage lg:hover:bg-white/10 lg:hover:text-white"
            }`}
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6 lg:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={item.icon} />
            </svg>
            <span className="lg:hidden">{item.short}</span>
            <span className="hidden lg:inline">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
