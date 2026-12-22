"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { TerraDraw } from "terra-draw";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { acresOf, type PolygonGeometry } from "@/lib/geo";
import {
  BASE_MAPS,
  OVERLAY_OPACITY,
  OVERLAYS,
  RASTER_SOURCES,
  WET_COLORS,
  type BaseMap,
  type Overlay,
} from "@/lib/mapLayers";
import { WETNESS_LABEL, type SoilSummary } from "@/lib/soils/classify";
import ParcelSearch, { type FoundParcel } from "./ParcelSearch";

interface Field {
  id: string;
  name: string;
  acres: number;
  geometry: PolygonGeometry;
}

interface Pending {
  drawId: string | number;
  geometry: PolygonGeometry;
  acres: number;
}

// New York pilot: start on the whole state; the map zooms to the farm once it has fields.
const START = { center: [-75.8, 42.9] as [number, number], zoom: 6.3 };

interface SavedParcel {
  id: string;
  apn: string;
  geometry: PolygonGeometry | null;
}

const outlines = (items: { geometry: PolygonGeometry | null; apn: string }[]) => ({
  type: "FeatureCollection" as const,
  features: items
    .filter((p) => p.geometry)
    .map((p) => ({ type: "Feature" as const, properties: { label: p.apn }, geometry: p.geometry! })),
});

const toCollection = (fields: Field[]) => ({
  type: "FeatureCollection" as const,
  features: fields.map((f) => ({
    type: "Feature" as const,
    id: f.id,
    properties: { id: f.id },
    geometry: f.geometry,
  })),
});

/** One label point per field (polygon labels repeat on every map tile). */
const labelPoints = (fields: Field[]) => ({
  type: "FeatureCollection" as const,
  features: fields.map((f) => {
    const [[x0, y0], [x1, y1]] = boundsOf(f.geometry);
    return {
      type: "Feature" as const,
      properties: { label: `${f.name}\n${f.acres.toFixed(1)} ac` },
      geometry: { type: "Point" as const, coordinates: [(x0 + x1) / 2, (y0 + y1) / 2] },
    };
  }),
});

type SoilState = { status: "loading" } | { status: "error"; message: string; detail?: string } | ({ status: "ready"; source: string } & SoilSummary);

/** Wet and damp soil pieces from every loaded field, for the map. */
const wetFeatures = (soils: SoilState[]) => ({
  type: "FeatureCollection" as const,
  features: soils.flatMap((s) =>
    s.status === "ready"
      ? s.units
          .filter((u) => u.wetness > 0)
          .map((u) => ({ type: "Feature" as const, properties: { wetness: u.wetness }, geometry: u.geometry }))
      : [],
  ),
});

async function loadSoils(geometry: PolygonGeometry): Promise<SoilState> {
  try {
    const res = await fetch("/api/soils", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ geometry }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { status: "error", message: body.error ?? "Soil data couldn't be loaded.", detail: body.detail };
    return { status: "ready", ...body };
  } catch {
    return { status: "error", message: "Soil data couldn't be loaded." };
  }
}

function boundsOf(...geometries: PolygonGeometry[]): [[number, number], [number, number]] {
  const polys = geometries.flatMap((g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates));
  let [minX, minY, maxX, maxY] = [180, 90, -180, -90];
  for (const poly of polys)
    for (const [x, y] of poly[0]) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  return [
    [minX, minY],
    [maxX, maxY],
  ];
}

export default function FieldMap() {
  // "Show on map" links open /map?field=<id>.
  const focusId = useSearchParams().get("field");
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const drawRef = useRef<TerraDraw | null>(null);
  const [ready, setReady] = useState(false);
  const [fields, setFields] = useState<Field[]>([]);
  const [drawing, setDrawing] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"draw" | "parcel">("parcel");
  const [parcels, setParcels] = useState<SavedParcel[]>([]);
  const [preview, setPreview] = useState<FoundParcel[]>([]);
  // What the map last zoomed to by itself: a field's id, or "farm" for every field.
  const fittedTo = useRef<string | null>(null);
  const [base, setBase] = useState<BaseMap>("aerial");
  const [overlays, setOverlays] = useState<Set<Overlay>>(() => new Set<Overlay>(["wetSoils"]));
  const [layersOpen, setLayersOpen] = useState(false);
  const [liveAcres, setLiveAcres] = useState<number | null>(null);
  const [fieldSoils, setFieldSoils] = useState<Record<string, SoilState>>({});
  const [pendingSoils, setPendingSoils] = useState<SoilState | null>(null);

  // Set up the map and the drawing tool once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [maplibregl, { TerraDraw, TerraDrawPolygonMode }, { TerraDrawMapLibreGLAdapter }] =
        await Promise.all([import("maplibre-gl"), import("terra-draw"), import("terra-draw-maplibre-gl-adapter")]);
      if (cancelled || !container.current) return;
      maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");

      const map = new maplibregl.Map({
        container: container.current,
        ...START,
        style: {
          version: 8,
          glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
          sources: RASTER_SOURCES,
          // Base maps first, then the overlays; visibility follows the layer picker.
          layers: Object.keys(RASTER_SOURCES).map((id) => ({
            id,
            type: "raster" as const,
            source: id,
            layout: { visibility: id === "usgs-imagery" || id === "nys-ortho" ? ("visible" as const) : ("none" as const) },
            paint: OVERLAY_OPACITY[id] ? { "raster-opacity": OVERLAY_OPACITY[id] } : {},
          })),
        },
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
      mapRef.current = map;

      map.on("load", () => {
        map.addSource("fields", { type: "geojson", data: toCollection([]) });
        map.addLayer({
          id: "fields-fill",
          type: "fill",
          source: "fields",
          paint: { "fill-color": "#3f8f4f", "fill-opacity": 0.35 },
        });
        map.addSource("wet-soils", { type: "geojson", data: wetFeatures([]) });
        const wetColor = ["match", ["get", "wetness"], 1, WET_COLORS[1], 2, WET_COLORS[2], WET_COLORS[3]] as unknown as string;
        map.addLayer({
          id: "wet-soils-fill",
          type: "fill",
          source: "wet-soils",
          paint: { "fill-color": wetColor, "fill-opacity": 0.55 },
        });
        map.addLayer({
          id: "wet-soils-line",
          type: "line",
          source: "wet-soils",
          paint: { "line-color": wetColor, "line-width": 1 },
        });
        map.addLayer({
          id: "fields-line",
          type: "line",
          source: "fields",
          paint: { "line-color": "#ffffff", "line-width": 2 },
        });
        map.addSource("parcels", { type: "geojson", data: outlines([]) });
        map.addLayer({
          id: "parcels-line",
          type: "line",
          source: "parcels",
          paint: { "line-color": "#f5f0dc", "line-width": 1.5, "line-dasharray": [2, 2] },
        });
        map.addSource("preview", { type: "geojson", data: outlines([]) });
        map.addLayer({
          id: "preview-fill",
          type: "fill",
          source: "preview",
          paint: { "fill-color": "#f0c419", "fill-opacity": 0.25 },
        });
        map.addLayer({
          id: "preview-line",
          type: "line",
          source: "preview",
          paint: { "line-color": "#f0c419", "line-width": 3 },
        });
        map.addSource("field-labels", { type: "geojson", data: labelPoints([]) });
        map.addLayer({
          id: "fields-label",
          type: "symbol",
          source: "field-labels",
          layout: { "text-field": ["get", "label"], "text-font": ["Open Sans Semibold"], "text-size": 13 },
          paint: { "text-color": "#ffffff", "text-halo-color": "#00402d", "text-halo-width": 1.5 },
        });

        const draw = new TerraDraw({
          adapter: new TerraDrawMapLibreGLAdapter({ map }),
          modes: [
            new TerraDrawPolygonMode({
              styles: { fillColor: "#f0c419", fillOpacity: 0.3, outlineColor: "#f0c419", outlineWidth: 2 },
            }),
          ],
        });
        draw.start();
        // Show the acreage as the outline grows.
        draw.on("change", (ids) => {
          if (draw.getMode() !== "polygon") return;
          for (const id of ids) {
            const f = draw.getSnapshotFeature(id);
            if (f?.geometry.type !== "Polygon") continue;
            const ring = (f.geometry as { coordinates: number[][][] }).coordinates[0];
            setLiveAcres(ring.length >= 4 ? acresOf(f.geometry as PolygonGeometry) : 0);
          }
        });
        draw.on("finish", (id) => {
          const feature = draw.getSnapshotFeature(id);
          if (!feature || feature.geometry.type !== "Polygon") return;
          const geometry = feature.geometry as PolygonGeometry;
          draw.setMode("static");
          setDrawing(false);
          setLiveAcres(null);
          setPending({ drawId: id, geometry, acres: acresOf(geometry) });
          setPendingSoils({ status: "loading" });
          loadSoils(geometry).then(setPendingSoils);
        });
        drawRef.current = draw;
        setReady(true);
      });
    })();
    return () => {
      cancelled = true;
      drawRef.current?.stop();
      mapRef.current?.remove();
      drawRef.current = null;
      mapRef.current = null;
      // Next.js keeps this page's state while it is hidden, so the next visit
      // starts with a new, empty map that has to be filled and zoomed again.
      fittedTo.current = null;
      setReady(false);
      setDrawing(false);
      setLiveAcres(null);
    };
  }, []);

  // Load saved fields and parcels.
  useEffect(() => {
    fetch("/api/fields")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load fields."))))
      .then((d: { fields: Field[] }) => setFields(d.fields))
      .catch((e: Error) => setError(e.message));
    fetch("/api/parcels")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load parcels."))))
      .then((d: { parcels: SavedParcel[] }) => setParcels(d.parcels))
      .catch((e: Error) => setError(e.message));
  }, []);

  // Keep the map's layers in step with the lists.
  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("fields") as GeoJSONSource | undefined)?.setData(toCollection(fields));
    (mapRef.current?.getSource("field-labels") as GeoJSONSource | undefined)?.setData(labelPoints(fields));
    // The first time fields arrive, zoom to the linked field, or to the whole farm.
    const target = focusId ?? "farm";
    if (fittedTo.current !== target && fields.length > 0) {
      fittedTo.current = target;
      const linked = fields.filter((f) => f.id === focusId);
      const shown = linked.length > 0 ? linked : fields;
      mapRef.current?.fitBounds(boundsOf(...shown.map((f) => f.geometry)), { padding: 60, maxZoom: 16, duration: 0 });
    }
  }, [fields, focusId, ready]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("parcels") as GeoJSONSource | undefined)?.setData(outlines(parcels));
  }, [parcels, ready]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("preview") as GeoJSONSource | undefined)?.setData(outlines(preview));
  }, [preview, ready]);

  // Base map and overlays follow the layer picker.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const visible = new Set([
      ...BASE_MAPS.find((b) => b.id === base)!.layers,
      ...OVERLAYS.filter((o) => overlays.has(o.id)).flatMap((o) => o.layers),
    ]);
    for (const id of [...BASE_MAPS.flatMap((b) => b.layers), ...OVERLAYS.flatMap((o) => o.layers)]) {
      map.setLayoutProperty(id, "visibility", visible.has(id) ? "visible" : "none");
    }
  }, [base, overlays, ready]);

  // With wet soils on, look up each saved field once (one at a time, to go easy on the USDA service).
  useEffect(() => {
    if (!overlays.has("wetSoils")) return;
    const todo = fields.filter((f) => !fieldSoils[f.id]);
    if (todo.length === 0) return;
    let stop = false;
    (async () => {
      for (const f of todo) {
        if (stop) return;
        setFieldSoils((m) => ({ ...m, [f.id]: { status: "loading" } }));
        const result = await loadSoils(f.geometry);
        setFieldSoils((m) => ({ ...m, [f.id]: result }));
      }
    })();
    return () => {
      stop = true;
    };
    // fieldSoils is read only to skip fields already started.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, overlays]);

  useEffect(() => {
    if (!ready) return;
    const states = [...fields.map((f) => fieldSoils[f.id]).filter(Boolean), ...(pendingSoils ? [pendingSoils] : [])];
    (mapRef.current?.getSource("wet-soils") as GeoJSONSource | undefined)?.setData(wetFeatures(states));
  }, [fields, fieldSoils, pendingSoils, ready]);

  const toggleOverlay = (id: Overlay) =>
    setOverlays((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const showPreview = useCallback((found: FoundParcel[], focus?: FoundParcel) => {
    setPreview(found);
    const target = (focus ? [focus] : found).map((p) => p.geometry).filter((g): g is PolygonGeometry => g != null);
    if (target.length) mapRef.current?.fitBounds(boundsOf(...target), { padding: 80, maxZoom: 16 });
  }, []);

  const parcelAdded = useCallback((result: { parcel: unknown; field: unknown | null }) => {
    const parcel = result.parcel as SavedParcel;
    setParcels((ps) => [...ps.filter((p) => p.id !== parcel.id), parcel]);
    if (result.field) setFields((fs) => [...fs, result.field as Field].sort((a, b) => a.name.localeCompare(b.name)));
  }, []);

  const startDrawing = () => {
    setError(null);
    drawRef.current?.setMode("polygon");
    setDrawing(true);
  };

  const discardPending = useCallback(() => {
    if (pending) drawRef.current?.removeFeatures([pending.drawId]);
    drawRef.current?.setMode("static");
    setPending(null);
    setPendingSoils(null);
    setLiveAcres(null);
    setDrawing(false);
    setName("");
  }, [pending]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pending) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, geometry: pending.geometry }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Could not save the field.");
      setFields((fs) => [...fs, body.field].sort((a, b) => a.name.localeCompare(b.name)));
      if (pendingSoils?.status === "ready") setFieldSoils((m) => ({ ...m, [body.field.id]: pendingSoils }));
      discardPending();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (f: Field) => {
    if (!window.confirm(`Delete ${f.name}? Its crop and cost records go with it.`)) return;
    const res = await fetch(`/api/fields/${f.id}`, { method: "DELETE" });
    if (res.ok) setFields((fs) => fs.filter((x) => x.id !== f.id));
    else setError("Could not delete the field.");
  };

  const zoomTo = (f: Field) => mapRef.current?.fitBounds(boundsOf(f.geometry), { padding: 60, maxZoom: 17 });

  const totalAcres = fields.reduce((a, f) => a + f.acres, 0);

  return (
    <div className="flex flex-1 flex-col lg:flex-row min-h-0">
      <div className="relative flex-1 min-h-[420px]">
        {/* MapLibre's stylesheet sets position: relative on the map element, so size it from a wrapper. */}
        <div className="absolute inset-0">
          <div ref={container} className="h-full w-full" aria-label="Farm map" />
        </div>
        {drawing && (
          <div className="absolute left-3 right-14 top-14 rounded-lg bg-white/95 px-4 py-3 text-sm shadow sm:right-auto">
            Click each corner of the field. Click the first point again to finish.
            {liveAcres != null && liveAcres > 0 && (
              <span className="mt-1 block text-base font-semibold text-green-900">About {liveAcres.toFixed(1)} acres so far</span>
            )}
          </div>
        )}
        <LayerPicker
          open={layersOpen}
          onToggle={() => setLayersOpen((o) => !o)}
          base={base}
          onBase={setBase}
          overlays={overlays}
          onOverlay={toggleOverlay}
        />
      </div>

      <aside id="add-field" className="w-full lg:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-stone-200 bg-white p-5 flex flex-col gap-4 overflow-y-auto">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Fields</h2>
          <span className="text-sm text-stone-600">
            {fields.length} fields · {totalAcres.toFixed(1)} ac
          </span>
        </div>

        <div role="tablist" aria-label="How to add land" className="grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1">
          <button
            role="tab"
            type="button"
            aria-selected={tab === "parcel"}
            onClick={() => setTab("parcel")}
            className={`min-h-11 rounded-md text-sm font-semibold ${tab === "parcel" ? "bg-white shadow" : "text-stone-600"}`}
          >
            Tax map ID
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={tab === "draw"}
            onClick={() => {
              setTab("draw");
              setPreview([]);
            }}
            className={`min-h-11 rounded-md text-sm font-semibold ${tab === "draw" ? "bg-white shadow" : "text-stone-600"}`}
          >
            Draw on map
          </button>
        </div>

        {tab === "parcel" && <ParcelSearch onPreview={showPreview} onAdded={parcelAdded} />}

        {tab === "draw" && !pending && (
          <button
            type="button"
            onClick={drawing ? discardPending : startDrawing}
            disabled={!ready}
            className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white disabled:opacity-50"
          >
            {drawing ? "Cancel drawing" : "+ Draw a field"}
          </button>
        )}

        {tab === "draw" && pending && (
          <form onSubmit={save} className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <p className="text-sm">
              New field: <strong>about {pending.acres.toFixed(1)} acres</strong>
            </p>
            {pendingSoils && <SoilNote soils={pendingSoils} detailed />}
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Field name
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. North 80"
                className="min-h-11 rounded-md border border-stone-300 px-3 font-normal"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="min-h-11 flex-1 rounded-lg bg-green-800 font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save field"}
              </button>
              <button type="button" onClick={discardPending} className="min-h-11 rounded-lg border border-stone-300 px-4">
                Discard
              </button>
            </div>
          </form>
        )}

        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <h3 className="mt-2 border-t border-stone-200 pt-4 text-base font-semibold">Your fields</h3>
        <ul className="flex flex-col gap-2">
          {fields.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50">
              <button type="button" onClick={() => zoomTo(f)} className="min-h-12 flex-1 px-3 text-left">
                <span className="block font-semibold">{f.name}</span>
                <span className="block text-sm text-stone-600">{f.acres.toFixed(1)} acres</span>
                {fieldSoils[f.id] && <SoilNote soils={fieldSoils[f.id]} />}
              </button>
              <Link
                href={`/fields/${f.id}`}
                className="flex min-h-11 items-center px-2 text-sm font-semibold text-green-800 hover:underline"
              >
                Records
              </Link>
              <button
                type="button"
                onClick={() => remove(f)}
                aria-label={`Delete ${f.name}`}
                className="min-h-11 px-3 text-sm text-stone-600 hover:text-red-800"
              >
                Delete
              </button>
            </li>
          ))}
          {fields.length === 0 && !pending && (
            <li className="text-sm text-stone-600">No fields yet. Add one by tax map ID or draw it on the map.</li>
          )}
        </ul>
      </aside>
    </div>
  );
}

function LayerPicker(props: {
  open: boolean;
  onToggle: () => void;
  base: BaseMap;
  onBase: (b: BaseMap) => void;
  overlays: Set<Overlay>;
  onOverlay: (o: Overlay) => void;
}) {
  return (
    <div className="pointer-events-none absolute bottom-8 left-3 top-3 z-10 flex max-w-[calc(100%-4.5rem)] flex-col items-start">
      <button
        type="button"
        onClick={props.onToggle}
        aria-expanded={props.open}
        className="pointer-events-auto min-h-10 rounded-lg bg-white/95 px-3 text-sm font-semibold text-stone-800 shadow"
      >
        Map layers
      </button>
      {props.open && (
        <div className="pointer-events-auto mt-2 min-h-0 w-72 max-w-full space-y-3 overflow-y-auto rounded-lg bg-white/95 p-3 text-sm shadow">
          <fieldset>
            <legend className="mb-1 font-semibold text-stone-800">Base map</legend>
            {BASE_MAPS.map((b) => (
              <label key={b.id} className="flex min-h-9 items-center gap-2">
                <input type="radio" name="base" checked={props.base === b.id} onChange={() => props.onBase(b.id)} />
                {b.label}
              </label>
            ))}
          </fieldset>
          <fieldset>
            <legend className="mb-1 font-semibold text-stone-800">Show</legend>
            {OVERLAYS.map((o) => (
              <label key={o.id} className="flex min-h-9 items-start gap-2 py-1">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={props.overlays.has(o.id)}
                  onChange={() => props.onOverlay(o.id)}
                />
                <span>
                  {o.label}
                  <span className="block text-xs text-stone-500">{o.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {props.overlays.has("wetSoils") && (
            <ul className="space-y-1 border-t border-stone-200 pt-2 text-xs text-stone-700" aria-label="Wet soil legend">
              {([3, 2, 1] as const).map((w) => (
                <li key={w} className="flex items-center gap-2">
                  <span className="inline-block h-3 w-5 rounded-sm" style={{ background: WET_COLORS[w], opacity: 0.8 }} />
                  {WETNESS_LABEL[w]}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/** One line (or a short list, when detailed) on where a field is likely wet. */
function SoilNote({ soils, detailed = false }: { soils: SoilState; detailed?: boolean }) {
  if (soils.status === "loading") return <span className="block text-xs text-stone-500">Checking soils for wet spots…</span>;
  if (soils.status === "error")
    return (
      <span className="block text-xs text-amber-800">
        {soils.message}
        {soils.detail && <span className="mt-1 block break-words text-stone-500">Details: {soils.detail}</span>}
      </span>
    );
  if (soils.units.length === 0) return <span className="block text-xs text-stone-500">No soil survey data here.</span>;
  const pct = (a: number) => (soils.fieldAcres > 0 ? Math.round((a / soils.fieldAcres) * 100) : 0);
  const summary =
    soils.wetAcres + soils.dampAcres === 0
      ? "No wet soils mapped"
      : [
          soils.wetAcres > 0 && `${soils.wetAcres} ac often wet (${pct(soils.wetAcres)}%)`,
          soils.dampAcres > 0 && `${soils.dampAcres} ac wet in spring`,
        ]
          .filter(Boolean)
          .join(" · ");
  return (
    <span className="block text-xs text-sky-900">
      <span className="font-semibold">{summary}</span>
      {detailed && (
        <span className="mt-1 block space-y-0.5 text-stone-700">
          {soils.units.slice(0, 4).map((u) => (
            <span key={u.mukey} className="block">
              {u.pct}% {u.name.split(",")[0]}: {u.drainage?.toLowerCase() ?? WETNESS_LABEL[u.wetness].toLowerCase()}
            </span>
          ))}
          <span className="block text-stone-500">From the {soils.source}. Check low spots on the ground.</span>
        </span>
      )}
    </span>
  );
}
