# Grow Forward Farming

Field-by-field profit and planting planner for row-crop farms. Farmers map their
fields, log crops and inputs, and see what each acre earns; later phases add
parcel lookup and soil-temperature planting alerts.

The product plan and clickable prototype live outside this repo; see the project
thread.

## What works today

- **Dashboard** (`/dashboard`): the page people land on after signing in.
  Everyone picks their own widgets and their order ("Choose widgets"), saved
  per farm in `dashboard_layouts`. To add a widget, add an entry to
  `src/lib/dashboard.ts` and its component to
  `src/components/dashboard/widgets.tsx`.
- **Farm forecast**: two weeks of daily temperature, rain, wind and soil
  temperature from Open-Meteo for the ZIP code in the farm's profile, or one
  chosen on the widget, or else the middle of the farm's fields, on the
  dashboard and the planting page. Other pages can read it from
  `GET /api/forecast`, which also says which place it is for (ZIP codes are
  located with the Census Bureau, `src/lib/weather/zip.ts`), or reuse `src/components/weather/ForecastPanel.tsx`.
- **Property** (`/map`): opens on a list of every field with its acres, planting
  status and a "Show on map" link. The map (`/map?view=map`) is one click away:
  trace field boundaries on aerial photos (New York's
  6-12 inch orthoimagery up close, USDA NAIP elsewhere), with the acreage shown
  live while tracing; name and save them, zoom to and delete fields. Saved acres
  are computed with PostGIS (geodesic area) and self-intersecting drawings are
  repaired.
- **Map layers**: switch between aerial photos and the USGS topo map, and turn
  on terrain shading, contour lines (USGS 3DEP), mapped wetlands (USFWS NWI)
  and wet soils.
- **Wet spots**: each field is checked against the USDA soil survey (SSURGO,
  via Soil Data Access). Soils are rated by drainage class, hydric share,
  flooding and ponding, shaded on the map, and summarized per field (for
  example "56 ac often wet (32%)"). Rules in `src/lib/soils/classify.ts`.
- **Parcel lookup by tax map ID (New York pilot)**: pick a county, type the
  tax map ID (print key) from the tax bill, preview the parcel on the map, and
  add it to the farm, optionally as a field. Data comes from New York State's
  free public tax parcel layer, which covers the counties that share their data
  (the list is in `src/lib/parcels/nys.ts`). Other counties can be added from
  their own GIS in `src/lib/parcels/counties.ts`, and Regrid covers other states
  when `REGRID_API_TOKEN` is set.
- **Field records** (`/fields/<id>`, "Records" in the field list): one season
  per crop year with crop, variety, planting and harvest dates, yield and sale
  price; a log of seed, fertilizer and spray inputs (saved products fill in
  their unit and last price); hours and custom-hire work; the field's land
  cost; and a live profit summary (revenue, cost and profit per acre,
  break-even, cost by category).
- **Data model** for farms, parcels, fields, seasons (field-years), input
  applications, labor and a product catalog (`src/db/schema.ts`).
- **Profit calculator** (`src/lib/profit.ts`): cost per acre by category,
  revenue, profit, break-even price and yield, with tests.

- **Finances** (`/farm`): every field for a crop year ranked by profit per
  acre, farm totals, results by crop, and costs per planted acre by category.
  "Show on map" opens the property map zoomed to that field (`/map?field=<id>`).

- **Sign-in** (`/signup`, `/login`): email and password accounts. Each
  account starts with one farm and can add more, and every page and API call
  only sees the data of the farm being shown. Passwords are hashed with scrypt; sessions are random tokens
  in an HttpOnly cookie, stored hashed in the database, good for 30 days.
  Failed sign-ins are rate limited in memory (one server only for now).

- **Crop Management** (`/crops`): one page for planning and planting. Each
  field's plan for a crop year holds its crop, seed, sprays, dates and estimated
  costs, kept apart from the actual costs on Finances. Below that, "When to
  plant" shows each field's soil temperature at about 2 inches and the 7-day forecast from Open-Meteo, checked against the crop
  recorded or planned for the coming season: Plant now, Getting close (with the likely
  date), Wait (too cold, too wet, cold snap or frost coming), or Off season.
  Rules live in `src/lib/planting/rules.ts`, with tests. The old `/plans` and
  `/planting` addresses redirect here.

- **Workforce and task management** (`/tasks`, "Workforce" in the menu): the
  farm's workers, each with their open jobs, next to the jobs that still need
  assigning. Workers are entries on a list, not accounts, with a phone, email,
  whether they agreed to texts, and certifications (flagged from 60 days before
  they expire). On a phone, "Text this to" (for
  workers who agreed) opens a ready-written message in the
  farmer's own messaging app; the app doesn't send texts itself. Jobs have a priority,
  due date, field and notes, and sort by priority and then due date; the "Tasks to
  assign" dashboard widget shows the same list. The forecast for the due date
  shows on each task when it is within two weeks.

- **Grants** (`/grants`): grants, cost share and farm payments for New York
  field-crop farms, nearest deadline first, checked against the farm's mapped
  acres and crops. The list is kept by hand in `src/lib/grants/catalog.ts`, each
  entry with its official page and the date it was checked; programs
  drop off the page once their deadline passes. Below it, open USDA grants come
  live from Grants.gov (`src/lib/grants/federal.ts`, no key). The "Grant
  deadlines" dashboard widget shows the same list.

- **Commodity prices** (dashboard widget, on every type of farm): the latest
  prices from USDA Market News for crops, milk, eggs, cattle, hogs, lambs and
  goats, and what fertilizer and diesel cost, each with its place, date and
  change. Crops also show the farm's own break-even. Each person picks which ones
  they see on each farm (`price_choices`); a new farm starts with what suits its
  type. The list of commodities and USDA reports, the nearest to New York, is in
  `src/lib/prices/prices.ts`, and how each report is read in
  `src/lib/prices/usda.ts`. Prices are asked for again after two hours, and one
  that is too old is marked. This needs a free `USDA_MARKET_NEWS_API_KEY`. The
  data is public domain; credit USDA.

- **Herd and milk** (`/herd`, dairy and mixed farms): head counts of milking
  cows, dry cows, heifers and calves by date, and milk by day or by bulk tank
  pickup (a pickup can cover up to 7 days, and its milk is spread evenly over
  them). Shows pounds per day and per cow for the latest 7 days against the 7
  before, a chart, and the latest butterfat, protein and somatic cell count.
  With a milk price ($ per 100 lb) and a feed cost ($ per milking cow per day),
  each dated and in force until the next, it also shows milk income less feed per
  cow. That is not full profit, and the page says what is left out. The "Herd
  size", "Milk income less feed", "Milk production" and "Milk quality" dashboard
  widgets show the same numbers. Rules in `src/lib/herd.ts`.

- **Inventory** (`/inventory`): the farm's equipment, with photos, condition,
  serial number, hours and value. Take or choose a photo and Claude (Anthropic's
  AI, `src/lib/inventory/readPhotos.ts`) fills in the type, make, model and
  whatever else it can read, for the farmer to check before saving. This needs
  `ANTHROPIC_API_KEY`; without it photos are still saved and the details are
  typed in. Each farm can have photos read 60 times a day. The browser shrinks
  photos before upload, and they are stored in the database
  (`equipment_photos`).

- **Farm profile** (`/profile`, the picture beside Sign out): the owner's name,
  sign-in email and picture, and the farm's name, type, legal (LLC) name, phone
  and address. Changing the email asks for the current password. The picture is
  cropped and shrunk in the browser and kept in the `user_photos` table, so it
  needs no file storage service.

- **Several farms** (`/profile`): one account can own any number of farms, each
  with its own fields, records, plans, equipment and workers. The farm being
  shown is kept on the session (`sessions.farm_id`), so `sessionFarmId()` is all
  a page or API route needs.
  Each farm has a type (`src/lib/farmTypes.ts`); menu sections and widgets marked
  with `farmTypes` only appear on those farms, so a dairy farm doesn't get the
  planting pages. Dashboards are saved per person and farm.
  With more than one farm, the header's picture opens a menu to switch.

Not yet: password reset by email, inviting a second person to a farm,
planting alerts sent by email or text.

## Look and wording

The name and tagline are in `src/lib/brand.ts`, the logo in
`src/components/Logo.tsx` (and `src/app/icon.svg`), and the earth-tone colors in
`src/app/globals.css`, which re-tints Tailwind's `green`, `stone`, `amber`,
`red` and `sky` so every page follows. Sections of the app are listed once, in
`src/components/NavTabs.tsx`: in a row under the header on wide screens, in a bar
along the bottom on phones and tablets. Only sections marked `primary` are in
that bar (phones have room for five) and the rest are under "More".

## Privacy and terms

`/privacy` and `/terms` are linked at the bottom of the welcome, sign-in and
profile pages. The business name, contact email and date are in `src/lib/legal.ts`.
When the app starts collecting
something new or calls another service, update the privacy page and its date.

## Run it locally

Needs Node 22+ and Docker (or any Postgres 16 with PostGIS 3).

```bash
npm install
cp .env.example .env.local
docker compose up -d        # Postgres + PostGIS on localhost:5432
npm run db:migrate
npm run dev                 # http://localhost:3000
```

To try parcel lookup without network access to the state service, set
`PARCEL_DEMO_DATA=1` in `.env.local` and search Steuben County for `123.00-1-5`.
Set `SOIL_DEMO_DATA=1` for made-up soils when the USDA service can't be reached.
Set `WEATHER_DEMO_DATA=1` to see the planting page with made-up early-May
weather, and `PRICE_DEMO_DATA=1` for made-up commodity prices.


## Deploy to Vercel + Supabase

1. **Supabase**: create a project. Under Database → Extensions, turn on
   `postgis`. Under **Connect**, copy the *Transaction pooler* string
   (port 6543) and the *Session pooler* string (port 5432).
2. **Vercel**: import this GitHub repo (framework: Next.js). Add environment
   variables:
   - `DATABASE_URL`: the Transaction pooler string (the app's queries)
   - `MIGRATION_DATABASE_URL`: the Session pooler string (migrations)
   - Optional: `ANTHROPIC_API_KEY`, to fill in equipment details from photos
     (set a monthly spend limit in the Claude Console).
   - Optional: `USDA_MARKET_NEWS_API_KEY`, for commodity prices. Free: sign in at
     mymarketnews.ams.usda.gov and copy the API key from your profile.
   - Optional: `OPEN_METEO_API_KEY`. Don't set the `*_DEMO_DATA` variables on the
     live site: they replace real weather, parcels and soils with made-up ones.
3. Deploy. The `vercel-build` script applies any new migrations in `drizzle/`
   and then builds, so the database tables are created or updated on every
   production deploy. Preview deploys skip migrations because they share the
   live database; set `MIGRATE_PREVIEWS=1` if you give previews their own.

### Custom domain (growforwardfarming.com)

In Vercel, open the project's **Settings → Domains → Add Existing**, add
`growforwardfarming.com` with its `www` version, and copy the DNS records it
shows into the domain registrar's DNS page. Nothing in the app needs changing:
links are relative and sign-in cookies belong to whichever address is open, so
people sign in once more on the new one.

Notes: keep connection strings in Vercel's settings only. The failed-sign-in
limit is kept in memory per server instance, so on Vercel it is a soft limit
until it moves to the database.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm test` | Run unit tests (Vitest) |
| `npm run typecheck` / `npm run lint` | Type-check / lint |
| `npm run db:generate` | Create a migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |

## Notes

- All map layers are free public services (USGS, USDA, USFWS, NYS) that allow
  tracing. Google satellite imagery isn't used: Google's terms bar creating map
  data by tracing its imagery.
- MapLibre's web worker is copied into `public/vendor/` on `npm install`
  (`scripts/copy-maplibre-worker.mjs`); Next.js can't serve it from
  `node_modules` directly.
