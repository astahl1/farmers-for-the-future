"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { weekOfMilk, type HerdData } from "@/lib/herd";
import { useGet } from "../useGet";
import { HerdFigures, MarginFigures, MilkFigures, QualityFigures } from "./figures";
import MilkChart from "./MilkChart";

function HerdWidget({ children }: { children: (data: HerdData) => ReactNode }) {
  const { data, error } = useGet<HerdData>("/api/herd");
  if (!data) return <p className={`text-sm ${error ? "text-red-800" : "text-stone-600"}`}>{error ?? "Loading…"}</p>;
  return (
    <>
      {children(data)}
      <Link href="/herd" className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-green-900 underline">
        See herd and milk
      </Link>
    </>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-sm text-stone-600">{children}</p>;
const NO_MILK = <Empty>No milk recorded yet.</Empty>;

export const HerdSizeWidget = () => (
  <HerdWidget>{(d) => (d.counts.length ? <HerdFigures count={d.counts[0]} /> : <Empty>No herd count yet.</Empty>)}</HerdWidget>
);

export const MilkWidget = () => (
  <HerdWidget>
    {(d) => {
      const week = weekOfMilk(d.milk);
      return week ? (
        <div className="grid items-start gap-5 md:grid-cols-2">
          <div>
            <MilkFigures milk={d.milk} />
          </div>
          <MilkChart records={d.milk} end={week.end} days={30} />
        </div>
      ) : (
        NO_MILK
      );
    }}
  </HerdWidget>
);

export const MilkQualityWidget = () => <HerdWidget>{(d) => (d.milk.length ? <QualityFigures milk={d.milk} /> : NO_MILK)}</HerdWidget>;

export const MilkIncomeWidget = () => <HerdWidget>{(d) => (d.milk.length ? <MarginFigures milk={d.milk} rates={d.rates} /> : NO_MILK)}</HerdWidget>;
