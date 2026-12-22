"use client";

import { useState } from "react";
import { defaultWidgets, moveWidget, widgetInfo, widgetsFor, type WidgetId } from "@/lib/dashboard";
import type { FarmType } from "@/lib/farmTypes";
import { card, primaryButton, send } from "../records/format";
import { WIDGET_BODY } from "./widgets";

const plainButton = "min-h-11 rounded-lg border border-stone-300 bg-white px-4 font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-40";

export default function Dashboard({ initialWidgets, farmType }: { initialWidgets: WidgetId[]; farmType: FarmType }) {
  const [saved, setSaved] = useState(initialWidgets);
  /** The choice being edited, or null when not customizing. */
  const [draft, setDraft] = useState<WidgetId[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shown = draft ?? saved;
  const edit = (next: WidgetId[] | null) => {
    setError(null);
    setDraft(next);
  };

  async function save(widgets: WidgetId[]) {
    setSaving(true);
    setError(null);
    try {
      await send("/api/dashboard", "PUT", { widgets });
      setSaved(widgets);
      setDraft(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-forest">Dashboard</h1>
          <p className="text-stone-600">Your farm at a glance.</p>
        </div>
        {!draft && (
          <button type="button" className={plainButton} onClick={() => edit(saved)}>
            Choose widgets
          </button>
        )}
      </div>

      {draft && (
        <Picker farmType={farmType} chosen={draft} saving={saving} error={error} onChange={edit} onSave={() => save(draft)} onCancel={() => edit(null)} />
      )}

      {shown.length === 0 ? (
        <section className={card}>
          <p className="text-stone-700">
            {draft ? "Tick a widget above to add it here." : "Your dashboard is empty. Use “Choose widgets” to add some."}
          </p>
        </section>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {shown.map((id, i) => {
            const info = widgetInfo(id);
            const Body = WIDGET_BODY[id];
            return (
              <section
                key={id}
                aria-labelledby={`widget-${id}`}
                className={`${card} min-w-0 ${info.wide ? "md:col-span-2" : ""} ${draft ? "outline-2 outline-dashed outline-stone-300" : ""}`}
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 id={`widget-${id}`} className="text-lg font-semibold">
                    {info.title}
                  </h2>
                  {draft && (
                    <div className="flex gap-2 text-sm">
                      <button
                        type="button"
                        className={plainButton}
                        disabled={saving || i === 0}
                        aria-label={`Move ${info.title} up`}
                        onClick={() => edit(moveWidget(draft, i, -1))}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={plainButton}
                        disabled={saving || i === draft.length - 1}
                        aria-label={`Move ${info.title} down`}
                        onClick={() => edit(moveWidget(draft, i, 1))}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={plainButton}
                        disabled={saving}
                        aria-label={`Remove ${info.title}`}
                        onClick={() => edit(draft.filter((w) => w !== id))}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
                <Body />
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}

function Picker(props: {
  farmType: FarmType;
  chosen: WidgetId[];
  saving: boolean;
  error: string | null;
  onChange: (widgets: WidgetId[]) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const { farmType, chosen, saving, error, onChange, onSave, onCancel } = props;
  return (
    <section className={card} aria-labelledby="picker-heading">
      <h2 id="picker-heading" className="text-lg font-semibold">
        Choose your widgets
      </h2>
      <p className="mb-4 text-sm text-stone-600">Tick what you want to see. Use the arrows on each widget below to change the order.</p>
      <ul className="grid gap-2 md:grid-cols-2">
        {widgetsFor(farmType).map((w) => (
          <li key={w.id}>
            <label className="flex h-full cursor-pointer items-start gap-3 rounded-lg border border-stone-200 p-3 has-checked:border-green-800 has-checked:bg-green-50">
              <input
                type="checkbox"
                className="mt-0.5 h-5 w-5 shrink-0 accent-green-800"
                checked={chosen.includes(w.id)}
                disabled={saving}
                onChange={(e) => onChange(e.target.checked ? [...chosen, w.id] : chosen.filter((id) => id !== w.id))}
              />
              <span>
                <span className="block font-semibold">{w.title}</span>
                <span className="block text-sm text-stone-600">{w.description}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={primaryButton} disabled={saving} onClick={onSave}>
          {saving ? "Saving…" : "Save dashboard"}
        </button>
        <button type="button" className={plainButton} disabled={saving} onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className={`${plainButton} sm:ml-auto`} disabled={saving} onClick={() => onChange(defaultWidgets(farmType))}>
          Reset to defaults
        </button>
      </div>
    </section>
  );
}
