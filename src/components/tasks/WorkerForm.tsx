"use client";

import { useState } from "react";
import { formatPhone, type Certification, type WorkerRow } from "@/lib/tasks";
import { inputClass, labelClass, primaryButton } from "../records/format";

const CERTIFICATIONS = ["Pesticide applicator license", "Commercial driver's license (CDL)", "Forklift operator", "Tractor safety", "First aid and CPR"];

export type WorkerValues = Omit<WorkerRow, "id">;
type CertificationFields = { key: number; name: string; number: string; expiresOn: string };

const toFields = (c: Certification, key: number): CertificationFields => ({ key, name: c.name, number: c.number ?? "", expiresOn: c.expiresOn ?? "" });

/** Adds a worker, or edits one when `worker` is given. */
export default function WorkerForm({
  worker,
  onSubmit,
  onCancel,
}: {
  worker?: WorkerRow;
  onSubmit: (values: WorkerValues) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(worker?.name ?? "");
  const [phone, setPhone] = useState(worker?.phone ? formatPhone(worker.phone) : "");
  const [email, setEmail] = useState(worker?.email ?? "");
  const [smsConsent, setSmsConsent] = useState(worker?.smsConsent ?? false);
  const [certs, setCerts] = useState((worker?.certifications ?? []).map(toFields));
  const [nextKey, setNextKey] = useState(certs.length);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setCert = (key: number, change: Partial<CertificationFields>) =>
    setCerts((cs) => cs.map((c) => (c.key === key ? { ...c, ...change } : c)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        name,
        phone: phone || null,
        email: email || null,
        smsConsent: smsConsent && !!phone.trim(),
        certifications: certs.map((c) => ({ name: c.name, number: c.number || null, expiresOn: c.expiresOn || null })),
      });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} aria-label={worker ? `Edit ${worker.name}` : "New worker"} className="grid gap-4 sm:grid-cols-2">
      <label className={`${labelClass} sm:col-span-2`}>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoFocus autoComplete="off" className={inputClass} />
      </label>
      <label className={labelClass}>
        Mobile phone
        <input
          type="tel"
          value={phone}
          onChange={(e) => {
            setPhone(e.target.value);
            // The agreement was for the old number.
            setSmsConsent(false);
          }}
          placeholder="585-555-0123"
          maxLength={30}
          autoComplete="off"
          className={inputClass}
        />
      </label>
      <label className={labelClass}>
        Email
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} autoComplete="off" className={inputClass} />
      </label>
      <label className="flex min-h-11 items-center gap-3 text-sm text-stone-800 sm:col-span-2">
        <input type="checkbox" checked={smsConsent} onChange={(e) => setSmsConsent(e.target.checked)} disabled={!phone.trim()} className="h-5 w-5 shrink-0" />
        This worker agreed to get text messages about work at this number
      </label>

      <fieldset className="min-w-0 space-y-3 sm:col-span-2">
        <legend className="text-sm font-semibold text-stone-800">Certifications</legend>
        {certs.map((c, i) => (
          <div key={c.key} className="grid grid-cols-2 gap-3 rounded-lg bg-stone-50 p-3">
            <label className={`${labelClass} col-span-2`}>
              Certification
              <input
                list="certification-names"
                value={c.name}
                onChange={(e) => setCert(c.key, { name: e.target.value })}
                placeholder="Pesticide applicator license"
                maxLength={120}
                required
                className={inputClass}
              />
            </label>
            <label className={`${labelClass} min-w-0`}>
              Number
              <input value={c.number} onChange={(e) => setCert(c.key, { number: e.target.value })} maxLength={60} autoComplete="off" className={inputClass} />
            </label>
            <label className={`${labelClass} min-w-0`}>
              Expires
              <input type="date" value={c.expiresOn} onChange={(e) => setCert(c.key, { expiresOn: e.target.value })} className={inputClass} />
            </label>
            <button
              type="button"
              onClick={() => setCerts((cs) => cs.filter((x) => x.key !== c.key))}
              aria-label={`Remove certification ${c.name || i + 1}`}
              className="col-span-2 min-h-11 justify-self-start text-sm text-stone-600 hover:text-red-800"
            >
              Remove certification
            </button>
          </div>
        ))}
        <datalist id="certification-names">
          {CERTIFICATIONS.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button
          type="button"
          onClick={() => {
            setCerts((cs) => [...cs, { key: nextKey, name: "", number: "", expiresOn: "" }]);
            setNextKey((k) => k + 1);
          }}
          className="block min-h-11 text-sm font-semibold text-green-900 underline"
        >
          Add a certification
        </button>
      </fieldset>

      {error && (
        <p role="alert" className="text-sm text-red-800 sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : worker ? "Save changes" : "Save worker"}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 px-4">
          Cancel
        </button>
      </div>
    </form>
  );
}
