"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CROP_FARMS, MILK_FARMS, suits, type FarmType } from "@/lib/farmTypes";

type NavItem = {
  href: string;
  label: string;
  /** The label under the icon on phones. */
  short: string;
  match: string[];
  /** A 24×24 line drawing. */
  icon: string;
  /** Always in the bar. The other sections sit under "More" until the screen is wide enough for all of them. */
  primary?: boolean;
  /** Only these types of farm have the section. Leave it out for all of them. */
  farmTypes?: FarmType[];
};

/** Phones have room for five primary sections next to "More". */
export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", short: "Home", match: ["/dashboard"], icon: "M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z", primary: true },
  { href: "/herd", label: "Herd and milk", short: "Herd", match: ["/herd"], icon: "M10 3h4v4l2.5 3.5V21h-9V10.5L10 7zM7.5 14h9", primary: true, farmTypes: MILK_FARMS },
  { href: "/map", label: "Field map", short: "Map", match: ["/map"], icon: "M4 6.5 9.5 4l5 2.5L20 4v13.5L14.5 20l-5-2.5L4 20zM9.5 4v13.5M14.5 6.5V20", primary: true },
  { href: "/plans", label: "Field plans", short: "Plans", match: ["/plans"], icon: "M6 4h12v16H6zM9 9h6M9 12.5h6M9 16h3.5", farmTypes: CROP_FARMS },
  { href: "/farm", label: "Farm finances", short: "Finances", match: ["/farm", "/fields"], icon: "M4 20h16M6.5 20v-6M12 20V10M17.5 20V5", primary: true, farmTypes: CROP_FARMS },
  { href: "/planting", label: "Planting", short: "Planting", match: ["/planting"], icon: "M12 20v-9M12 14c-5 0-7-2.5-7-7 5 0 7 2.5 7 7ZM12 11c0-4.5 2.5-7 7-7 0 4.5-2.5 7-7 7ZM5 20h14", farmTypes: CROP_FARMS },
  { href: "/tasks", label: "Workforce", short: "Work", match: ["/tasks"], icon: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-4 2.5-6 6.5-6 1.5 0 2.8.3 3.8.9M14.5 17.5l2.2 2.2 4.8-5.2", primary: true },
  { href: "/inventory", label: "Inventory", short: "Inventory", match: ["/inventory"], icon: "M4 7h4l1.5-2.5h5L16 7h4v12H4zM12 9.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z", primary: true },
  { href: "/grants", label: "Grants", short: "Grants", match: ["/grants"], icon: "M12 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM9 13l-1.5 7 4.5-2.5 4.5 2.5L15 13" },
];

/** How many sections fit next to "More" on a phone. */
const BAR_ROOM = 5;
const MORE_ICON = "M5 12h.01M12 12h.01M19 12h.01";

const isActive = (item: NavItem, path: string | null) =>
  !!path && item.match.some((m) => path === m || path.startsWith(`${m}/`));

/** A tab in the bar: icon over a short label on phones and tablets, the full label in the header. */
const tabClass = (active: boolean) =>
  `flex h-16 w-full flex-col items-center justify-center gap-0.5 whitespace-nowrap border-t-3 text-xs font-semibold lg:h-auto lg:w-auto lg:border-t-0 lg:border-b-3 lg:px-3 xl:px-2 2xl:px-3 lg:pt-[3px] lg:text-[0.9375rem] ${
    active
      ? "border-green-800 text-green-900 lg:border-wheat lg:text-white"
      : "border-transparent text-stone-600 lg:text-sage lg:hover:bg-white/10 lg:hover:text-white"
  }`;

/** The app's main sections, with the current one highlighted. */
export default function NavTabs({ farmType }: { farmType: FarmType }) {
  return <NavList path={usePathname()} farmType={farmType} />;
}

/**
 * The sections for a given path; with no path (while loading), none is highlighted.
 * With no farm type yet, only the sections every farm has are shown.
 * Phones and tablets show the bar along the bottom, in thumb's reach. Wide screens
 * show it in the header, and from `xl` most farms have room for every section without "More".
 */
export function NavList({ path, farmType }: { path: string | null; farmType: FarmType | null }) {
  const sections = NAV.filter((item) => (farmType ? suits(item, farmType) : !item.farmTypes));
  const primary = sections.filter((item) => item.primary).slice(0, BAR_ROOM);
  const overflow = sections.filter((item) => !primary.includes(item));
  // Farms with both crops and animals have more sections than fit beside the farm's name until `2xl`.
  const long = sections.length > 8;
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const more = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!more.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <nav
      aria-label="Main"
      data-bottom-nav
      className="fixed inset-x-0 bottom-0 z-40 grid auto-cols-fr grid-flow-col border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)] lg:static lg:flex lg:gap-1 xl:gap-0 2xl:gap-1 lg:self-stretch lg:border-0 lg:bg-transparent lg:pb-0"
    >
      {primary.map((item) => (
        <Tab key={item.href} item={item} active={isActive(item, path)} onClick={() => setOpen(false)} />
      ))}
      <div ref={more} className={`relative flex ${long ? "2xl:hidden" : "xl:hidden"}`}>
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen(!open)}
          className={`cursor-pointer ${tabClass(overflow.some((item) => isActive(item, path)))}`}
        >
          <Icon d={MORE_ICON} className="lg:hidden" strokeWidth={3} />
          More
        </button>
        <div
          id={menuId}
          hidden={!open}
          className="absolute right-2 bottom-full mb-2 min-w-52 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg lg:top-full lg:bottom-auto lg:mt-1 lg:mb-0"
        >
          {overflow.map((item) => {
            const active = isActive(item, path);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`flex min-h-12 items-center gap-3 rounded-lg px-3 font-semibold ${
                  active ? "bg-green-50 text-green-900" : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                <Icon d={item.icon} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
      {overflow.map((item) => (
        <Tab key={item.href} item={item} active={isActive(item, path)} className={long ? "hidden 2xl:flex" : "hidden xl:flex"} />
      ))}
    </nav>
  );
}

function Tab({
  item,
  active,
  className = "flex",
  onClick,
}: {
  item: NavItem;
  active: boolean;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <div className={className}>
      <Link
        href={item.href}
        aria-label={item.label}
        aria-current={active ? "page" : undefined}
        onClick={onClick}
        className={tabClass(active)}
      >
        <Icon d={item.icon} className="lg:hidden" />
        <span className="lg:hidden">{item.short}</span>
        <span className="hidden lg:inline">{item.label}</span>
      </Link>
    </div>
  );
}

function Icon({ d, className = "", strokeWidth = 1.8 }: { d: string; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-6 w-6 shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
