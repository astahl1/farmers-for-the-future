import type { RasterSourceSpecification } from "maplibre-gl";

/**
 * Free, public map services for the New York pilot. None need a key, and
 * tracing field boundaries over them is allowed (US government and NYS data).
 */

const arcgisExport = (service: string, extra = "") =>
  `${service}/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=png32&transparent=true&f=image${extra}`;

export const RASTER_SOURCES: Record<string, RasterSourceSpecification> = {
  // Statewide USDA NAIP / USGS imagery: the backdrop everywhere.
  "usgs-imagery": {
    type: "raster",
    tiles: ["https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}"],
    tileSize: 256,
    maxzoom: 16,
    attribution: "USDA NAIP, USGS The National Map",
  },
  // New York's own 6-12 inch orthophotos (2022-2025), much sharper up close.
  "nys-ortho": {
    type: "raster",
    tiles: [arcgisExport("https://orthos.its.ny.gov/arcgis/rest/services/wms/Latest/MapServer")],
    tileSize: 256,
    minzoom: 12,
    maxzoom: 20,
    attribution: "NYS ITS Geospatial Services orthoimagery",
  },
  "usgs-topo": {
    type: "raster",
    tiles: ["https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}"],
    tileSize: 256,
    maxzoom: 16,
    attribution: "USGS The National Map",
  },
  hillshade: {
    type: "raster",
    tiles: ["https://basemap.nationalmap.gov/arcgis/rest/services/USGSShadedReliefOnly/MapServer/tile/{z}/{y}/{x}"],
    tileSize: 256,
    maxzoom: 16,
    attribution: "USGS 3DEP shaded relief",
  },
  contours: {
    type: "raster",
    tiles: [arcgisExport("https://carto.nationalmap.gov/arcgis/rest/services/contours/MapServer")],
    tileSize: 256,
    minzoom: 12,
    attribution: "USGS 3DEP contours",
  },
  wetlands: {
    type: "raster",
    tiles: [arcgisExport("https://fwspublicservices.wim.usgs.gov/wetlandsmapservice/rest/services/Wetlands/MapServer", "&layers=show:0")],
    tileSize: 256,
    minzoom: 11,
    attribution: "USFWS National Wetlands Inventory",
  },
};

export type BaseMap = "aerial" | "topo";
export type Overlay = "hillshade" | "contours" | "wetlands" | "wetSoils";

export const BASE_MAPS: { id: BaseMap; label: string; layers: string[] }[] = [
  { id: "aerial", label: "Aerial photo", layers: ["usgs-imagery", "nys-ortho"] },
  { id: "topo", label: "Topo map", layers: ["usgs-topo"] },
];

export const OVERLAYS: { id: Overlay; label: string; hint: string; layers: string[] }[] = [
  { id: "hillshade", label: "Terrain shading", hint: "Hills and low ground, from USGS elevation data", layers: ["hillshade"] },
  { id: "contours", label: "Contour lines", hint: "Elevation lines; zoom in to see them", layers: ["contours"] },
  { id: "wetlands", label: "Mapped wetlands", hint: "US Fish & Wildlife wetlands inventory", layers: ["wetlands"] },
  { id: "wetSoils", label: "Wet soils in fields", hint: "Poorly drained soils from the USDA soil survey", layers: ["wet-soils-fill", "wet-soils-line"] },
];

export const OVERLAY_OPACITY: Record<string, number> = { hillshade: 0.45, contours: 0.9, wetlands: 0.65 };

/** Wetness 1-3 → fill color (light to deep blue). */
export const WET_COLORS = { 1: "#7dd3fc", 2: "#0ea5e9", 3: "#1e40af" } as const;
