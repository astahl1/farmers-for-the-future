"use client";

import { useRouter } from "next/navigation";
import { useState, type ComponentProps, type SubmitEvent } from "react";
import { FARM_TYPES } from "@/lib/farmTypes";
import { STATES, type Profile } from "@/lib/profile";
import { formatPhone } from "@/lib/tasks";
import { card, inputClass, labelClass, primaryButton, send } from "../records/format";
import PhotoPicker from "./PhotoPicker";

type Values = Record<Exclude<keyof Profile, "farmId">, string>;

const toValues = (p: Profile): Values => ({
  ownerName: p.ownerName,
  email: p.email,
  farmName: p.farmName,
  farmType: p.farmType,
  legalName: p.legalName ?? "",
  phone: p.phone ? formatPhone(p.phone) : "",
  street: p.street ?? "",
  street2: p.street2 ?? "",
  city: p.city ?? "",
  county: p.county ?? "",
  state: p.state ?? "",
  zip: p.zip ?? "",
});

/** Updates the owner's and the farm's details. */
export default function ProfileForm({ profile, photo }: { profile: Profile; photo: string | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(profile);
  const [values, setValues] = useState(toValues(profile));
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const emailChanged = values.email.trim().toLowerCase() !== saved.email;

  const field = (key: keyof Values) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => {
      setValues((v) => ({ ...v, [key]: e.target.value }));
      setMessage(null);
    },
  });

  const submit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const d = await send<{ profile: Profile }>("/api/profile", "PUT", { ...values, farmId: saved.farmId, ...(emailChanged && { currentPassword: password }) });
      setSaved(d.profile);
      setValues(toValues(d.profile));
      setPassword("");
      setMessage({ text: "Saved.", error: false });
      // The header shows the farm's name too.
      router.refresh();
    } catch (err) {
      setMessage({ text: (err as Error).message, error: true });
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <section className={card} aria-labelledby="owner-heading">
        <h2 id="owner-heading" className="mb-4 text-lg font-bold text-forest">Owner</h2>
        <PhotoPicker name={saved.ownerName} photo={photo} />
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Your name" autoComplete="name" maxLength={80} required {...field("ownerName")} />
          <Field label="Email" type="email" autoComplete="email" maxLength={254} required hint="You sign in with this." {...field("email")} />
          {emailChanged && (
            <div className="sm:col-span-2">
              <Field
                label="Current password"
                type="password"
                autoComplete="current-password"
                maxLength={200}
                required
                hint="Needed because you're changing the email you sign in with."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
        </div>
      </section>

      <section className={card} aria-labelledby="farm-heading">
        <h2 id="farm-heading" className="mb-4 text-lg font-bold text-forest">Farm</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Farm name" autoComplete="off" maxLength={80} required {...field("farmName")} />
          <label className={labelClass}>
            Type of farm
            <select className={inputClass} {...field("farmType")}>
              {FARM_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <Field label="LLC or legal name" autoComplete="organization" maxLength={120} hint="As registered, if you have one." {...field("legalName")} />
          <Field label="Phone" type="tel" autoComplete="tel-national" maxLength={30} placeholder="585-555-0123" {...field("phone")} />
        </div>
      </section>

      <section className={card} aria-labelledby="address-heading">
        <h2 id="address-heading" className="mb-4 text-lg font-bold text-forest">Farm address</h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-6">
          <div className="col-span-2 sm:col-span-4">
            <Field label="Street" autoComplete="address-line1" maxLength={120} {...field("street")} />
          </div>
          <div className="col-span-2">
            <Field label="Unit or PO box" autoComplete="address-line2" maxLength={120} {...field("street2")} />
          </div>
          <div className="col-span-2 sm:col-span-3">
            <Field label="City or town" autoComplete="address-level2" maxLength={80} {...field("city")} />
          </div>
          <div className="col-span-2 sm:col-span-3">
            <Field label="County" autoComplete="off" maxLength={80} {...field("county")} />
          </div>
          <label className={`${labelClass} sm:col-span-3`}>
            State
            <select autoComplete="address-level1" className={inputClass} {...field("state")}>
              <option value="">Choose</option>
              {STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-3">
            <Field label="ZIP code" inputMode="numeric" autoComplete="postal-code" maxLength={10} {...field("zip")} />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy ? "Saving…" : "Save changes"}
        </button>
        {message && (
          <p role={message.error ? "alert" : "status"} className={message.error ? "text-red-800" : "font-semibold text-green-900"}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}

function Field({ label, hint, ...input }: { label: string; hint?: string } & ComponentProps<"input">) {
  return (
    <label className={labelClass}>
      {label}
      <input className={inputClass} {...input} />
      {hint && <span className="font-normal text-stone-600">{hint}</span>}
    </label>
  );
}
