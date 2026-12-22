"use client";

import { useState } from "react";
import { FIELD_STATUSES, planCosts, seedNeed, statusLabel, type FieldPlanRow, type FieldStatus } from "@/lib/plans";
import { send, usd } from "../records/format";

const STATUS_STYLE: Record<FieldStatus, string> = {
  planted: "border-sky-300 bg-sky-50 text-sky-900",
  growing: "border-green-300 bg-green-50 text-green-900",
  harvest: "border-amber-300 bg-amber-50 text-amber-900",
  resting: "border-stone-300 bg-stone-50 text-stone-700",
};

export const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });

const Cost = ({ value }: { value: number | null }) =>
  value == null ? <span className="block text-amber-800">No cost yet</span> : <span className="block text-stone-600">{usd(value)}</span>;

/**
 * Every field with its status, planned crop, seed, sprays and harvest, each with
 * its estimated cost. Used by the Crop Management page and the dashboard widget.
 */
export default function PlanTable({
  rows,
  onStatus,
  action,
}: {
  rows: FieldPlanRow[];
  onStatus: (fieldId: string, status: FieldStatus | null) => void;
  /** The link or button that opens a field's plan. */
  action: (row: FieldPlanRow) => React.ReactNode;
}) {
  return (
    // relative keeps the screen-reader-only labels inside the scrolling area
    <div className="relative overflow-x-auto">
      <table className="w-full min-w-[860px] text-sm">
        <thead>
          <tr className="border-b border-stone-200 text-left text-xs text-stone-600">
            <th scope="col" className="py-2 pr-3 font-semibold">Field</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Status now</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Scheduled to plant</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Seed needed</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Spray program</th>
            <th scope="col" className="py-2 pr-3 font-semibold">Harvest</th>
            <th scope="col" className="py-2 pr-3 text-right font-semibold">Estimated cost</th>
            <th scope="col"><span className="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.fieldId} className="border-b border-stone-100 align-top">
              <th scope="row" className="py-3 pr-3 text-left font-semibold text-stone-900">
                {r.fieldName}
                <span className="block font-normal text-stone-600">{r.acres.toFixed(1)} ac</span>
              </th>
              <td className="py-3 pr-3">
                <StatusPicker row={r} onStatus={onStatus} />
              </td>
              <PlanCells row={r} />
              <td className="py-1.5 text-right">{action(r)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlanCells({ row: { plan, acres } }: { row: FieldPlanRow }) {
  if (!plan || !plan.crop)
    return (
      <td colSpan={5} className="py-3 pr-3 text-stone-600">
        {plan ? "Resting this year" : "No plan yet"}
      </td>
    );
  const costs = planCosts(plan, acres);
  const seed = seedNeed(plan, acres);
  return (
    <>
      <td className="py-3 pr-3">
        <span className="font-medium">{plan.crop}</span>
        {plan.variety && <span className="text-stone-600"> · {plan.variety}</span>}
        <span className="block">{plan.plantingDate ? `Around ${shortDate(plan.plantingDate)}` : "No date yet"}</span>
        <Cost value={costs.planting} />
      </td>
      <td className="py-3 pr-3">
        {!seed ? (
          "No rate yet"
        ) : (
          <>
            {seed.bags != null && <span className="block">{seed.bags.toLocaleString("en-US")} bag{seed.bags === 1 ? "" : "s"}</span>}
            <span className="block text-stone-600">
              {seed.amount.toLocaleString("en-US", { maximumFractionDigits: 0 })} {plan.seedUnit}
            </span>
          </>
        )}
        <Cost value={costs.seed} />
      </td>
      <td className="py-3 pr-3">
        {plan.sprays.length === 0 ? (
          <span className="text-stone-600">None planned</span>
        ) : (
          <ul className="flex flex-col gap-1">
            {plan.sprays.map((s, i) => (
              <li key={i}>
                {s.sprayOn ? `${shortDate(s.sprayOn)}: ` : ""}
                {s.productName}
                <Cost value={costs.sprays[i]} />
              </li>
            ))}
          </ul>
        )}
      </td>
      <td className="py-3 pr-3">
        {plan.harvestDate ? `Around ${shortDate(plan.harvestDate)}` : "No date yet"}
        <Cost value={costs.harvest} />
      </td>
      <td className="py-3 pr-3 text-right">
        {costs.total > 0 && (
          <>
            <span className="font-semibold">{usd(costs.total)}</span>
            <span className="block text-stone-600">{usd(costs.total / acres)} per acre</span>
          </>
        )}
        {costs.missing.length > 0 && <span className="block text-amber-800">Missing {costs.missing.join(", ")}</span>}
      </td>
    </>
  );
}

/** Shows a field's status and saves the farmer's own choice. */
export function StatusPicker({ row, onStatus }: { row: FieldPlanRow; onStatus: (fieldId: string, status: FieldStatus | null) => void }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const change = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const status = (e.target.value || null) as FieldStatus | null;
    setBusy(true);
    setFailed(false);
    try {
      await send(`/api/fields/${row.fieldId}`, "PATCH", { status });
      onStatus(row.fieldId, status);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <select
        aria-label={`Status of ${row.fieldName}`}
        value={row.statusSet ? row.status : ""}
        onChange={change}
        disabled={busy}
        className={`min-h-11 rounded-md border px-2 font-semibold ${STATUS_STYLE[row.status]}`}
      >
        <option value="">{statusLabel(row.autoStatus)} (auto)</option>
        {FIELD_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      {failed && <span role="alert" className="block text-red-800">Not saved. Try again.</span>}
    </>
  );
}
