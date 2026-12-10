# Farmers for the Future

Field-by-field profit and planting planner for row-crop farms. Farmers map their
fields, log crops and inputs, and see what each acre earns; later phases add
parcel lookup and soil-temperature planting alerts.

The product plan and clickable prototype live outside this repo; see the project
thread.

## What works today

- **Field map** (`/map`): draw field boundaries on satellite imagery, name and
  save them, see acres, zoom to and delete fields. Acres are computed on the
  server with PostGIS (geodesic area) and self-intersecting drawings are repaired.
- **Data model** for farms, parcels, fields, seasons (field-years), input
  applications, labor and a product catalog (`src/db/schema.ts`).
- **Profit calculator** (`src/lib/profit.ts`): cost per acre by category,
  revenue, profit, break-even price and yield, with tests.

Not yet: sign-in (everything belongs to one default farm for now), parcel
lookup, crop and input entry screens, weather and planting alerts.

## Run it locally

Needs Node 22+ and Docker (or any Postgres 16 with PostGIS 3).

```bash
npm install
cp .env.example .env.local
docker compose up -d        # Postgres + PostGIS on localhost:5432
npm run db:migrate
npm run dev                 # http://localhost:3000
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run unit tests (Vitest) |
| `npm run typecheck` / `npm run lint` | Type-check / lint |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |

## Notes

- The satellite imagery is Esri World Imagery, fine for development. Production
  needs a licensed imagery provider (Mapbox or MapTiler) before launch.
- MapLibre's web worker is copied into `public/vendor/` on `npm install`
  (`scripts/copy-maplibre-worker.mjs`); Next.js can't serve it from
  `node_modules` directly.
