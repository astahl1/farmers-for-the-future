"use client";

import { useEffect, useRef, useState } from "react";
import { CATEGORIES, MAX_PHOTOS, photoUrl, STATUSES, type EquipmentRow } from "@/lib/inventory/inventory";
import { applyReading, READ_FIELDS, type PhotoReading, type ReadField } from "@/lib/inventory/reading";
import { inputClass, labelClass, primaryButton, send } from "../records/format";
import PhotoButtons from "./PhotoButtons";
import { photoForm, shrinkPhoto, type NewPhoto } from "./shrinkPhoto";

const numberOrNull = (s: string) => (s.trim() === "" ? null : Number(s.replace(/[$,\s]/g, "")));

/**
 * Adds equipment, or edits it when `equipment` is given. Each new photo is read
 * and fills in whatever the farmer hasn't typed; nothing is saved until they press Save.
 */
export default function EquipmentForm({
  equipment,
  firstPhotos = [],
  canReadPhotos,
  onSaved,
  onCancel,
}: {
  equipment?: EquipmentRow;
  /** Photos taken before the form opened. */
  firstPhotos?: File[];
  canReadPhotos: boolean;
  onSaved: (saved: EquipmentRow) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    name: equipment?.name ?? "",
    category: equipment?.category ?? "",
    status: equipment?.status ?? "working",
    make: equipment?.make ?? "",
    model: equipment?.model ?? "",
    year: equipment?.year?.toString() ?? "",
    serialNumber: equipment?.serialNumber ?? "",
    hours: equipment?.hours?.toString() ?? "",
    value: equipment?.value?.toString() ?? "",
    notes: equipment?.notes ?? "",
  });
  const [kept, setKept] = useState(equipment?.photoIds ?? []);
  const [added, setAdded] = useState<NewPhoto[]>([]);
  const [check, setCheck] = useState<ReadField[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Details the farmer entered; a photo never replaces these.
  const touched = useRef(new Set<string>(READ_FIELDS.filter((f) => equipment?.[f] != null)));
  const latestRead = useRef(0);
  const addedRef = useRef<NewPhoto[]>([]);
  const started = useRef(false);

  const updateAdded = (photos: NewPhoto[]) => {
    addedRef.current = photos;
    setAdded(photos);
  };

  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    touched.current.add(name);
    setCheck((c) => c.filter((f) => f !== name));
    setForm((f) => ({ ...f, [name]: value }));
  };

  const read = async (photos: NewPhoto[]) => {
    const turn = ++latestRead.current;
    setReading(true);
    setMessage(null);
    try {
      const d = await send<{ reading: PhotoReading }>("/api/inventory/read", "POST", photoForm(photos));
      if (turn !== latestRead.current) return;
      if (!d.reading.isEquipment) {
        setMessage("No equipment was recognized in the photo. Try a photo of the whole machine, or fill in the details yourself.");
        return;
      }
      const { filled, check: unsure } = applyReading(form, d.reading, touched.current);
      setForm((f) => applyReading(f, d.reading, touched.current).form);
      setCheck(unsure);
      setMessage(filled.length ? "Details filled in from your photo. Check them before you save." : "The photo didn't add any new details.");
    } catch (e) {
      if (turn === latestRead.current) setMessage((e as Error).message);
    } finally {
      if (turn === latestRead.current) setReading(false);
    }
  };

  const addFiles = async (files: File[]) => {
    setError(null);
    const room = MAX_PHOTOS - kept.length - addedRef.current.length;
    if (files.length > room) setError(`Only ${MAX_PHOTOS} photos fit, so the extra ones were left out.`);
    setPreparing(true);
    try {
      const photos: NewPhoto[] = [];
      // One at a time: phones run out of memory opening several large photos at once.
      for (const f of files.slice(0, room)) photos.push(await shrinkPhoto(f));
      if (!photos.length) return;
      const all = [...addedRef.current, ...photos];
      updateAdded(all);
      if (canReadPhotos) void read(all);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPreparing(false);
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the photos picked before the form opened are prepared once
    if (firstPhotos.length) void addFiles(firstPhotos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const removeAdded = (photo: NewPhoto) => {
    URL.revokeObjectURL(photo.preview);
    updateAdded(addedRef.current.filter((p) => p !== photo));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numbers = { year: numberOrNull(form.year), hours: numberOrNull(form.hours), value: numberOrNull(form.value) };
    if (Object.values(numbers).some(Number.isNaN)) {
      setError("Year, hours and worth need to be numbers.");
      return;
    }
    setSaving(true);
    setError(null);
    const item = { ...form, ...numbers };
    try {
      const d = equipment
        ? await send<{ equipment: EquipmentRow }>(
            `/api/inventory/${equipment.id}`,
            "PUT",
            photoForm(added, { ...item, removePhotoIds: equipment.photoIds.filter((id) => !kept.includes(id)) }),
          )
        : await send<{ equipment: EquipmentRow }>("/api/inventory", "POST", photoForm(added, item));
      added.forEach((p) => URL.revokeObjectURL(p.preview));
      onSaved(d.equipment);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const count = kept.length + added.length;
  const label = (field: ReadField, text: string) => (
    <span className="flex flex-wrap items-center justify-between gap-x-2">
      {text}
      {check.includes(field) && <span className="rounded-full bg-amber-50 px-2 text-xs text-amber-900">Best guess, please check</span>}
    </span>
  );

  return (
    <form onSubmit={submit} aria-label={equipment ? `Edit ${equipment.name}` : "Add equipment"} className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-3 sm:col-span-2">
        {count > 0 && (
          <ul className="flex flex-wrap gap-3">
            {kept.map((id, i) => (
              <Thumb key={id} src={photoUrl(id, "thumb")} number={i + 1} onRemove={() => setKept((k) => k.filter((x) => x !== id))} />
            ))}
            {added.map((p, i) => (
              <Thumb key={p.id} src={p.preview} number={kept.length + i + 1} onRemove={() => removeAdded(p)} />
            ))}
          </ul>
        )}
        {count < MAX_PHOTOS && (
          <div className="flex flex-wrap items-center gap-2">
            <PhotoButtons onFiles={addFiles} disabled={preparing || saving} takeLabel={count ? "Take another photo" : "Take a photo"} />
          </div>
        )}
        <p className="text-sm text-stone-600">
          {canReadPhotos
            ? "An AI service (Claude) reads your photos to fill in the details. A close-up of the ID plate helps with the model and serial number."
            : "Photo reading isn't turned on yet, so photos are saved but you fill in the details."}
        </p>
        <p role="status" className={`text-sm font-semibold text-green-900 ${preparing || reading || message ? "" : "sr-only"}`}>
          {preparing ? "Preparing your photo…" : reading ? "Reading your photo. This can take a few seconds…" : message}
        </p>
      </div>
      <label className={`${labelClass} sm:col-span-2`}>
        {label("name", "Name")}
        <input name="name" value={form.name} onChange={change} className={inputClass} placeholder="Green tractor, grain cart, shop compressor" maxLength={120} required />
      </label>
      <label className={labelClass}>
        {label("category", "Type")}
        <select name="category" value={form.category} onChange={change} className={inputClass} required>
          <option value="">Pick a type</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Condition
        <select name="status" value={form.status} onChange={change} className={inputClass}>
          {STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        {label("make", "Make")}
        <input name="make" value={form.make} onChange={change} className={inputClass} maxLength={80} />
      </label>
      <label className={labelClass}>
        {label("model", "Model")}
        <input name="model" value={form.model} onChange={change} className={inputClass} maxLength={80} />
      </label>
      <label className={labelClass}>
        {label("year", "Year")}
        <input name="year" value={form.year} onChange={change} className={inputClass} inputMode="numeric" maxLength={4} />
      </label>
      <label className={labelClass}>
        {label("serialNumber", "Serial number")}
        <input name="serialNumber" value={form.serialNumber} onChange={change} className={inputClass} maxLength={80} autoComplete="off" />
      </label>
      <label className={labelClass}>
        {label("hours", "Hours on the meter")}
        <input name="hours" value={form.hours} onChange={change} className={inputClass} inputMode="decimal" />
      </label>
      <label className={labelClass}>
        What it&apos;s worth ($)
        <input name="value" value={form.value} onChange={change} className={inputClass} inputMode="decimal" />
      </label>
      <label className={`${labelClass} sm:col-span-2`}>
        Notes
        <textarea name="notes" value={form.notes} onChange={change} rows={2} maxLength={2000} className={`${inputClass} py-2`} />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-800 sm:col-span-2">
          {error}
        </p>
      )}
      <div className="flex gap-2 sm:col-span-2">
        <button type="submit" disabled={saving || preparing} className={primaryButton}>
          {saving ? "Saving…" : equipment ? "Save changes" : "Save to inventory"}
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-stone-300 px-4">
          Cancel
        </button>
      </div>
    </form>
  );
}

function Thumb({ src, number, onRemove }: { src: string; number: number; onRemove: () => void }) {
  return (
    <li className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element -- private photos, already thumbnail size */}
      <img src={src} alt={`Photo ${number}`} className="h-28 w-36 rounded-lg object-cover" />
      <button type="button" onClick={onRemove} aria-label={`Remove photo ${number}`} className="absolute top-1 right-1 grid h-11 w-11 place-items-center rounded-full bg-stone-900/75 text-xl text-white">
        ×
      </button>
    </li>
  );
}
