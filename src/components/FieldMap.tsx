"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { TerraDraw } from "terra-draw";
import { useCallback, useEffect, useRef, useState } from "react";
import { acresOf, type PolygonGeometry } from "@/lib/geo";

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

// Central Iowa. Later this centers on the farm's county.
const START = { center: [-93.62, 42.03] as [number, number], zoom: 13 };

const toCollection = (fields: Field[]) => ({
  type: "FeatureCollection" as const,
  features: fields.map((f) => ({
    type: "Feature" as const,
    id: f.id,
    properties: { id: f.id, label: `${f.name}\n${f.acres.toFixed(1)} ac` },
    geometry: f.geometry,
  })),
});

function boundsOf(geometry: PolygonGeometry): [[number, number], [number, number]] {
  const polys = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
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
        map.addLayer({
          id: "fields-label",
          type: "symbol",
          source: "fields",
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

  // Load saved fields.
  useEffect(() => {
    fetch("/api/fields")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Could not load fields."))))
      .then((d: { fields: Field[] }) => setFields(d.fields))
      .catch((e: Error) => setError(e.message));
  }, []);

  // Keep the map's field layer in step with the list.
  useEffect(() => {
    if (!ready) return;
    (mapRef.current?.getSource("fields") as GeoJSONSource | undefined)?.setData(toCollection(fields));
  }, [fields, ready]);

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

        {!pending && (
          <button
            type="button"
            onClick={drawing ? discardPending : startDrawing}
            disabled={!ready}
            className="min-h-11 rounded-lg bg-green-800 px-4 font-semibold text-white disabled:opacity-50"
          >
            {drawing ? "Cancel drawing" : "+ Draw a field"}
          </button>
        )}

        {pending && (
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

        <ul className="flex flex-col gap-2">
          {fields.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50">
              <button type="button" onClick={() => zoomTo(f)} className="min-h-12 flex-1 px-3 text-left">
                <span className="block font-semibold">{f.name}</span>
                <span className="block text-sm text-stone-600">{f.acres.toFixed(1)} acres</span>
              </button>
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
            <li className="text-sm text-stone-600">No fields yet. Draw your first field on the map.</li>
          )}
        </ul>
      </aside>
    </div>
  );
}
