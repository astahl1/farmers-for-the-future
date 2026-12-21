"use client";

import { useEffect, useState } from "react";
import { send } from "./records/format";

// Requests on their way, so widgets that need the same data share one.
const inFlight = new Map<string, Promise<unknown>>();

function getOnce<T>(url: string): Promise<T> {
  const running = inFlight.get(url);
  if (running) return running as Promise<T>;
  const request = send<T>(url, "GET").finally(() => inFlight.delete(url));
  inFlight.set(url, request);
  return request;
}

/** Loads JSON from the app's API. It loads again whenever the page is shown again. */
export function useGet<T>(url: string): { data: T | null; error: string | null } {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let stale = false;
    getOnce<T>(url).then(
      (data) => !stale && setState({ data, error: null }),
      (e: Error) => !stale && setState((s) => ({ data: s.data, error: e.message })),
    );
    return () => {
      stale = true;
    };
  }, [url]);
  return state;
}
