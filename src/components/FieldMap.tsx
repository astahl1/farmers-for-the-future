"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { TerraDraw } from "terra-draw";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { acresOf, type PolygonGeometry } from "@/lib/geo";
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
  const fitted = useRef(false);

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
          sources: {
            imagery: {
              type: "raster",
              tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
              tileSize: 256,
              maxzoom: 19,
              attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
            },
          },
          layers: [{ id: "imagery", type: "raster", source: "imagery" }],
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
          paint: { "text-color": "#ffffff", "text-halo-color": "#1c2b22", "text-halo-width": 1.5 },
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
        draw.on("finish", (id) => {
          const feature = draw.getSnapshotFeature(id);
          if (!feature || feature.geometry.type !== "Polygon") return;
          const geometry = feature.geometry as PolygonGeometry;
          draw.setMode("static");
          setDrawing(false);
          setPending({ drawId: id, geometry, acres: acresOf(geometry) });
        });
        drawRef.current = draw;
        setReady(true);
      });
    })();
    return () => {
      cancelled = true;
      drawRef.current?.stop();
      mapRef.current?.remove();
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
    // The first time fields arrive, zoom the map to the farm.
    if (!fitted.current && fields.length > 0) {
      fitted.current = true;
      mapRef.current?.fitBounds(boundsOf(...fields.map((f) => f.geometry)), { padding: 60, maxZoom: 16, duration: 0 });
    }
  }, [fields, ready]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("parcels") as GeoJSONSource | undefined)?.setData(outlines(parcels));
  }, [parcels, ready]);

  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("preview") as GeoJSONSource | undefined)?.setData(outlines(preview));
  }, [preview, ready]);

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
          <div className="absolute left-3 top-3 rounded-lg bg-white/95 px-4 py-3 text-sm shadow">
            Click each corner of the field. Click the first point again to finish.
          </div>
        )}
      </div>

      <aside className="w-full lg:w-96 shrink-0 border-t lg:border-t-0 lg:border-l border-stone-200 bg-white p-5 flex flex-col gap-4 overflow-y-auto">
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
              New field: <strong>{pending.acres.toFixed(1)} acres</strong>
            </p>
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
