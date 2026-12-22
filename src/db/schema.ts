import {
  boolean,
  customType,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import type { FarmType } from "@/lib/farmTypes";

const bytea = customType<{ data: Buffer }>({
  dataType() {
    return "bytea";
  },
});

/**
 * PostGIS MultiPolygon in WGS84 (lat/long). Read it with ST_AsGeoJSON and
 * write it with ST_GeomFromGeoJSON; see src/db/fields.ts.
 */
const multiPolygon = customType<{ data: string; driverData: string }>({
  dataType() {
    return "geometry(MultiPolygon, 4326)";
  },
});

export const tenure = pgEnum("tenure", ["owned", "cash_rent", "share_rent"]);

export const inputCategory = pgEnum("input_category", [
  "seed",
  "fertilizer",
  "herbicide",
  "pesticide",
  "fungicide",
  "other_spray",
  "custom_work",
  "other",
]);

export const fieldStatus = pgEnum("field_status", ["planted", "growing", "harvest", "resting"]);

/** A person who signs in. Email is stored lowercased. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  /** scrypt hash; see src/lib/auth/password.ts. */
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** A signed-in browser. The id is the SHA-256 of the cookie token, so a leaked table can't be replayed. */
export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** The farm this browser is looking at. Null means the account's first farm. */
    farmId: uuid("farm_id").references((): AnyPgColumn => farms.id, { onDelete: "set null" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

/** The dashboard widgets a person chose for a farm, in order. No row means the defaults; ids are in src/lib/dashboard.ts. */
export const dashboardLayouts = pgTable("dashboard_layouts", {
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  farmId: uuid("farm_id")
    .notNull()
    .references((): AnyPgColumn => farms.id, { onDelete: "cascade" }),
  widgets: text("widgets").array().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.farmId] })]);

/** The commodities a person picked for a farm's price widget. No row means the ones that suit the farm; ids are in src/lib/prices/prices.ts. */
export const priceChoices = pgTable("price_choices", {
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  farmId: uuid("farm_id")
    .notNull()
    .references((): AnyPgColumn => farms.id, { onDelete: "cascade" }),
  commodities: text("commodities").array().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.userId, t.farmId] })]);

/**
 * A person's profile picture, a square JPEG shrunk in the browser to a few KB (src/lib/profile.ts).
 * Its own table, so reading an account never loads the image.
 */
export const userPhotos = pgTable("user_photos", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  image: bytea("image").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const farms = pgTable("farms", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** The account that owns the farm. An account can own several. */
  ownerId: uuid("owner_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: text("type").$type<FarmType>().notNull().default("field_crops"),
  /** The registered business name, e.g. "Taylor Road Farms LLC", when it differs from the farm's name. */
  legalName: text("legal_name"),
  /** US number as +1 and ten digits. */
  phone: text("phone"),
  street: text("street"),
  /** Apartment, suite or PO box. */
  street2: text("street2"),
  city: text("city"),
  county: text("county"),
  state: text("state"),
  zip: text("zip"),
  /** The ZIP code to show weather for, when it isn't the address's. */
  weatherZip: text("weather_zip"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("farms_owner_idx").on(t.ownerId)]);

/** A tax parcel the farm owns or rents, as found by APN or on the map. */
export const parcels = pgTable(
  "parcels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    /** Tax map ID as the county writes it (NY: the print key, e.g. 123.00-1-5). */
    apn: text("apn").notNull(),
    state: text("state"),
    county: text("county"),
    municipality: text("municipality"),
    /** New York municipality code; SWIS + print key is unique statewide. */
    swis: text("swis"),
    countyFips: text("county_fips"),
    ownerName: text("owner_name"),
    deededAcres: numeric("deeded_acres", { precision: 10, scale: 2 }),
    tenure: tenure("tenure").notNull().default("owned"),
    /** Cash rent, or for owned land the yearly taxes plus interest, $ per acre. */
    landCostPerAcre: numeric("land_cost_per_acre", { precision: 10, scale: 2 }),
    boundary: multiPolygon("boundary"),
    /** Which data service the record came from. */
    source: text("source"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique("parcels_farm_location_apn_unique").on(t.farmId, t.state, t.county, t.swis, t.apn).nullsNotDistinct(), index("parcels_boundary_gix").using("gist", t.boundary)],
);

/** A field the farmer manages as one unit; it may cover parts of several parcels. */
export const fields = pgTable(
  "fields",
  {
  id: uuid("id").primaryKey().defaultRandom(),
  farmId: uuid("farm_id")
    .notNull()
    .references(() => farms.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  boundary: multiPolygon("boundary").notNull(),
  /** Computed from the boundary on save; the farmer can override it. */
  tillableAcres: numeric("tillable_acres", { precision: 10, scale: 2 }).notNull(),
  irrigated: boolean("irrigated").notNull().default(false),
  landCostPerAcre: numeric("land_cost_per_acre", { precision: 10, scale: 2 }),
  /** Set by the farmer; null means work it out from the recorded dates (src/lib/plans.ts). */
  status: fieldStatus("status"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("fields_boundary_gix").using("gist", t.boundary)],
);

/** One field in one crop year. Every cost and every bushel hangs off a season. */
export const seasons = pgTable(
  "seasons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fieldId: uuid("field_id")
      .notNull()
      .references(() => fields.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    crop: text("crop").notNull(),
    variety: text("variety"),
    plantingDate: date("planting_date"),
    harvestDate: date("harvest_date"),
    /** Yield per acre in yieldUnit (bu for grain, ton for hay). Column name predates yieldUnit. */
    yieldBuPerAcre: numeric("yield_bu_per_acre", { precision: 8, scale: 2 }),
    /** Sale price per yieldUnit. */
    salePricePerBu: numeric("sale_price_per_bu", { precision: 8, scale: 4 }),
    yieldUnit: text("yield_unit").notNull().default("bu"),
    notes: text("notes"),
  },
  (t) => [unique().on(t.fieldId, t.year)],
);

/** Catalog of products with saved prices; farm_id null = shared default list. */
export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  farmId: uuid("farm_id").references(() => farms.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  category: inputCategory("category").notNull(),
  unit: text("unit").notNull(),
  defaultUnitCost: numeric("default_unit_cost", { precision: 10, scale: 4 }),
}, (t) => [unique("products_farm_name_category_unique").on(t.farmId, t.name, t.category).nullsNotDistinct()]);

/** Fertilizer, seed, chemical or custom work applied to a season. */
export const inputApplications = pgTable("input_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  seasonId: uuid("season_id")
    .notNull()
    .references(() => seasons.id, { onDelete: "cascade" }),
  appliedOn: date("applied_on"),
  category: inputCategory("category").notNull(),
  productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
  productName: text("product_name").notNull(),
  /** Units per acre, e.g. 180 (lb N) or 0.42 (bags). */
  rate: numeric("rate", { precision: 12, scale: 4 }).notNull(),
  unit: text("unit").notNull(),
  unitCost: numeric("unit_cost", { precision: 10, scale: 4 }).notNull(),
  acresApplied: numeric("acres_applied", { precision: 10, scale: 2 }).notNull(),
});

/** Hours spent on a field operation, plus any custom-hire charge. */
export const laborEntries = pgTable("labor_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  seasonId: uuid("season_id")
    .notNull()
    .references(() => seasons.id, { onDelete: "cascade" }),
  performedOn: date("performed_on"),
  operation: text("operation").notNull(),
  hours: numeric("hours", { precision: 8, scale: 2 }).notNull().default("0"),
  hourlyRate: numeric("hourly_rate", { precision: 8, scale: 2 }).notNull().default("0"),
  customCost: numeric("custom_cost", { precision: 10, scale: 2 }).notNull().default("0"),
});

/**
 * What the farmer intends for one field in one crop year, with estimated costs.
 * Kept apart from seasons, which hold what actually happened. A null crop means
 * the field rests that year; a null cost means "not estimated yet", not $0.
 */
export const fieldPlans = pgTable(
  "field_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fieldId: uuid("field_id")
      .notNull()
      .references(() => fields.id, { onDelete: "cascade" }),
    year: integer("year").notNull(),
    crop: text("crop"),
    variety: text("variety"),
    plantingDate: date("planting_date"),
    plantingCostPerAcre: numeric("planting_cost_per_acre", { precision: 10, scale: 2 }),
    /** Seed per acre in seedUnit. */
    seedRate: numeric("seed_rate", { precision: 12, scale: 2 }),
    seedUnit: text("seed_unit").notNull().default("seeds"),
    /** How many seedUnits come in one bag. */
    seedPerBag: numeric("seed_per_bag", { precision: 12, scale: 2 }),
    seedBagCost: numeric("seed_bag_cost", { precision: 10, scale: 2 }),
    harvestDate: date("harvest_date"),
    harvestCostPerAcre: numeric("harvest_cost_per_acre", { precision: 10, scale: 2 }),
    notes: text("notes"),
  },
  (t) => [unique("field_plans_field_year_unique").on(t.fieldId, t.year)],
);

/** One pass of a plan's spray program. */
export const plannedSprays = pgTable(
  "planned_sprays",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    planId: uuid("plan_id")
      .notNull()
      .references(() => fieldPlans.id, { onDelete: "cascade" }),
    sprayOn: date("spray_on"),
    category: inputCategory("category").notNull(),
    productName: text("product_name").notNull(),
    rate: numeric("rate", { precision: 12, scale: 4 }),
    unit: text("unit"),
    unitCost: numeric("unit_cost", { precision: 10, scale: 4 }),
    /** Cost of making the pass (custom hire, or fuel and time), on top of product. */
    applicationCostPerAcre: numeric("application_cost_per_acre", { precision: 10, scale: 2 }),
    /** Null means the whole field. */
    acres: numeric("acres", { precision: 10, scale: 2 }),
  },
  (t) => [index("planned_sprays_plan_idx").on(t.planId)],
);

export const taskPriority = pgEnum("task_priority", ["urgent", "high", "normal", "low"]);

/** Someone who does jobs on the farm. A name on a list, not a sign-in account. */
export const workers = pgTable(
  "workers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** US number as +1 and ten digits, the form text message services need. */
    phone: text("phone"),
    email: text("email"),
    /** When the farmer recorded that the worker agreed to text messages at `phone`; null means don't text. */
    smsConsentAt: timestamp("sms_consent_at", { withTimezone: true }),
    /** Set when the worker is taken off the list; the row stays so finished tasks keep the name. */
    removedAt: timestamp("removed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("workers_farm_idx").on(t.farmId)],
);

/** A license or training a worker holds, e.g. a pesticide applicator license. */
export const workerCertifications = pgTable(
  "worker_certifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    workerId: uuid("worker_id")
      .notNull()
      .references(() => workers.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** License or certificate number. */
    number: text("number"),
    expiresOn: date("expires_on"),
  },
  (t) => [index("worker_certifications_worker_idx").on(t.workerId)],
);

/** A job to do. It needs assigning while it is open and has no worker. */
export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes"),
    priority: taskPriority("priority").notNull().default("normal"),
    dueOn: date("due_on"),
    fieldId: uuid("field_id").references(() => fields.id, { onDelete: "set null" }),
    workerId: uuid("worker_id").references(() => workers.id, { onDelete: "set null" }),
    doneAt: timestamp("done_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("tasks_farm_idx").on(t.farmId)],
);

/** A machine, implement or tool the farm owns. Categories and statuses are listed in src/lib/inventory.ts. */
export const equipment = pgTable(
  "equipment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    category: text("category").notNull(),
    status: text("status").notNull().default("working"),
    make: text("make"),
    model: text("model"),
    year: integer("year"),
    serialNumber: text("serial_number"),
    /** Engine or machine hours when last checked. */
    hours: numeric("hours", { precision: 9, scale: 1 }),
    /** What the farmer says it is worth, in dollars. */
    value: numeric("value", { precision: 12, scale: 2 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("equipment_farm_idx").on(t.farmId)],
);

/**
 * Photos of equipment, oldest first; the first is the one shown in the list.
 * The browser shrinks them before upload, so they are small enough to keep here.
 * Never select `full` or `thumb` when listing.
 */
export const equipmentPhotos = pgTable(
  "equipment_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    equipmentId: uuid("equipment_id")
      .notNull()
      .references(() => equipment.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    /** JPEG, up to 1600 px on the long side. */
    full: bytea("full").notNull(),
    /** JPEG, up to 480 px on the long side. */
    thumb: bytea("thumb").notNull(),
  },
  (t) => [index("equipment_photos_equipment_idx").on(t.equipmentId)],
);

/** How many times a farm had photos read by AI on one day (UTC), to cap the cost. */
export const photoReads = pgTable(
  "photo_reads",
  {
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    count: integer("count").notNull(),
  },
  (t) => [primaryKey({ columns: [t.farmId, t.day] })],
);

/** How many animals a dairy farm had on a day. The newest count is the current herd. */
export const herdCounts = pgTable(
  "herd_counts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    countedOn: date("counted_on").notNull(),
    milking: integer("milking").notNull(),
    dry: integer("dry").notNull(),
    heifers: integer("heifers").notNull(),
    calves: integer("calves").notNull(),
  },
  (t) => [unique("herd_counts_farm_date_unique").on(t.farmId, t.countedOn)],
);

/** Milk from one day, or from one bulk tank pickup that covers several days. */
export const milkRecords = pgTable(
  "milk_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    /** The last day the milk is from. */
    recordedOn: date("recorded_on").notNull(),
    /** How many days of milking it covers, ending on recordedOn. No two records cover the same day. */
    days: integer("days").notNull().default(1),
    pounds: integer("pounds").notNull(),
    cowsMilked: integer("cows_milked").notNull(),
    fatPct: numeric("fat_pct", { precision: 4, scale: 2, mode: "number" }),
    proteinPct: numeric("protein_pct", { precision: 4, scale: 2, mode: "number" }),
    /** Somatic cell count in thousands per mL, the way milk checks print it. */
    scc: integer("scc"),
  },
  (t) => [unique("milk_records_farm_date_unique").on(t.farmId, t.recordedOn)],
);

/** What a dairy farm is paid for milk and spends on feed, from a day on until the next row. */
export const dairyRates = pgTable(
  "dairy_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    farmId: uuid("farm_id")
      .notNull()
      .references(() => farms.id, { onDelete: "cascade" }),
    startsOn: date("starts_on").notNull(),
    /** Dollars per hundredweight (100 lb) of milk, after deductions. */
    milkPrice: numeric("milk_price", { precision: 6, scale: 2, mode: "number" }).notNull(),
    /** Dollars of feed per milking cow per day. */
    feedCost: numeric("feed_cost", { precision: 6, scale: 2, mode: "number" }).notNull(),
  },
  (t) => [unique("dairy_rates_farm_date_unique").on(t.farmId, t.startsOn)],
);
