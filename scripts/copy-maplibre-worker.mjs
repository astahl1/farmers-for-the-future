// MapLibre loads its web worker from a file next to its main module. Next.js
// bundles the main module elsewhere, so serve the worker from /public instead.
import { copyFileSync, mkdirSync } from "node:fs";

mkdirSync("public/vendor", { recursive: true });
copyFileSync("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", "public/vendor/maplibre-gl-worker.mjs");
