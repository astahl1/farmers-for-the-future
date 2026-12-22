export const usd = (n: number | null | undefined, digits = 0) =>
  n == null || !Number.isFinite(n)
    ? "—"
    : n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: digits, maximumFractionDigits: digits });

export const signedUsd = (n: number | null) => (n == null ? "—" : `${n >= 0 ? "+" : "−"}${usd(Math.abs(n))}`);

/** Sends JSON (or a FormData as it is) and returns the parsed body, throwing the server's error message on failure. */
export async function send<T>(url: string, method: string, body?: unknown): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(url, {
    method,
    // The browser sets a form's own content type.
    headers: body === undefined || form ? undefined : { "Content-Type": "application/json" },
    body: body === undefined || form ? body : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Request failed (${res.status}).`);
  return data as T;
}

export const inputClass = "min-h-11 w-full rounded-md border border-stone-300 bg-white px-3 text-base font-normal";
export const labelClass = "flex flex-col gap-1 text-sm font-semibold text-stone-800";
export const primaryButton = "min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white hover:bg-green-900 disabled:opacity-50";
export const card = "rounded-xl border border-stone-200 bg-white p-5";
