"use client";

import { useCallback, useEffect, useState } from "react";
import type { FarmPlans, FieldPlan, FieldStatus } from "@/lib/plans";
import { send } from "../records/format";

/** Loads one crop year of plans (the one being planned now when year is null). */
export function useFarmPlans(year: number | null) {
  const [data, setData] = useState<FarmPlans | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let stale = false;
    send<FarmPlans>(`/api/plans${year ? `?year=${year}` : ""}`, "GET")
      .then((d) => {
        if (stale) return;
        setData(d);
        setError(null);
      })
      .catch((e: Error) => !stale && setError(e.message));
    return () => {
      stale = true;
    };
  }, [year]);

  const setStatus = useCallback((fieldId: string, status: FieldStatus | null) => {
    setData((d) =>
      d && { ...d, fields: d.fields.map((f) => (f.fieldId === fieldId ? { ...f, status: status ?? f.autoStatus, statusSet: status != null } : f)) },
    );
  }, []);

  const setPlan = useCallback((fieldId: string, plan: FieldPlan | null) => {
    setData((d) => d && { ...d, fields: d.fields.map((f) => (f.fieldId === fieldId ? { ...f, plan } : f)) });
  }, []);

  return { data, error, setStatus, setPlan };
}
