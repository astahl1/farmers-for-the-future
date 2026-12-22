"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { CROP_FARMS, MILK_FARMS, suits, type FarmType } from "@/lib/farmTypes";
import { Icon, ICONS } from "./icons";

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
  { href: "/dashboard", label: "Dashboard", short: "Home", match: ["/dashboard"], icon: ICONS.home, primary: true },
  { href: "/herd", label: "Herd and milk", short: "Herd", match: ["/herd"], icon: ICONS.herd, primary: true, farmTypes: MILK_FARMS },
  { href: "/map", label: "Property", short: "Property", match: ["/map"], icon: ICONS.property, primary: true },
  { href: "/crops", label: "Crop Management", short: "Crops", match: ["/crops"], icon: ICONS.crops, farmTypes: CROP_FARMS },
  { href: "/farm", label: "Finances", short: "Finances", match: ["/farm", "/fields"], icon: ICONS.finances, primary: true, farmTypes: CROP_FARMS },
  { href: "/tasks", label: "Workforce", short: "Work", match: ["/tasks"], icon: ICONS.workforce, primary: true },
  { href: "/inventory", label: "Inventory", short: "Inventory", match: ["/inventory"], icon: ICONS.inventory, primary: true },
  { href: "/grants", label: "Grants", short: "Grants", match: ["/grants"], icon: ICONS.grants },
];

/** How many sections fit next to "More" on a phone. */
const BAR_ROOM = 5;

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
          <Icon d={ICONS.more} className="h-6 w-6 lg:hidden" strokeWidth={3} />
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
                className={`flex min-h-12 items-center gap-3 whitespace-nowrap rounded-lg px-3 font-semibold ${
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
        <Icon d={item.icon} className="h-6 w-6 lg:hidden" />
        <span className="lg:hidden">{item.short}</span>
        <span className="hidden lg:inline">{item.label}</span>
      </Link>
    </div>
  );
}
