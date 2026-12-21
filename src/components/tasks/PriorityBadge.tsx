import { PRIORITIES, type Priority } from "@/lib/tasks";

const BADGE: Record<Priority, string> = {
  urgent: "bg-red-800 text-white",
  high: "bg-amber-400 text-amber-950",
  normal: "bg-stone-200 text-stone-800",
  low: "border border-stone-300 text-stone-600",
};

export default function PriorityBadge({ priority }: { priority: Priority }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${BADGE[priority]}`}>
      {PRIORITIES.find((p) => p.value === priority)!.label}
    </span>
  );
}
