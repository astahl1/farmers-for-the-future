/** 24×24 line drawings for the menu and the welcome page. */
export const ICONS = {
  home: "M4 11 12 4l8 7v9h-5.5v-6h-5v6H4z",
  herd: "M10 3h4v4l2.5 3.5V21h-9V10.5L10 7zM7.5 14h9",
  property: "M4 6.5 9.5 4l5 2.5L20 4v13.5L14.5 20l-5-2.5L4 20zM9.5 4v13.5M14.5 6.5V20",
  crops: "M12 20v-9M12 14c-5 0-7-2.5-7-7 5 0 7 2.5 7 7ZM12 11c0-4.5 2.5-7 7-7 0 4.5-2.5 7-7 7ZM5 20h14",
  planting: "M10 13.5V6a2 2 0 1 1 4 0v7.5a4 4 0 1 1-4 0ZM12 10v7",
  finances: "M4 20h16M6.5 20v-6M12 20V10M17.5 20V5",
  workforce: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-4 2.5-6 6.5-6 1.5 0 2.8.3 3.8.9M14.5 17.5l2.2 2.2 4.8-5.2",
  inventory: "M4 7h4l1.5-2.5h5L16 7h4v12H4zM12 9.5a3.25 3.25 0 1 0 0 6.5 3.25 3.25 0 0 0 0-6.5Z",
  grants: "M12 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM9 13l-1.5 7 4.5-2.5 4.5 2.5L15 13",
  more: "M5 12h.01M12 12h.01M19 12h.01",
};

export function Icon({ d, className = "h-6 w-6", strokeWidth = 1.8 }: { d: string; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
