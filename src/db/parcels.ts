import { asc, eq, sql } from "drizzle-orm";
import { db } from "./index";
import { parcels } from "./schema";
import type { PolygonGeometry } from "@/lib/geo";
import type { ParcelResult } from "@/lib/parcels/types";

export interface SavedParcel {
  id: string;
  apn: string;
  county: string | null;
  municipality: string | null;
  ownerName: string | null;
  deededAcres: number | null;
  geometry: PolygonGeometry | null;
}

const columns = {
  id: parcels.id,
  apn: parcels.apn,
  county: parcels.county,
  municipality: parcels.municipality,
  ownerName: parcels.ownerName,
  deededAcres: parcels.deededAcres,
  geojson: sql<string | null>`ST_AsGeoJSON(${parcels.boundary}, 7)`,
};

type Row = { [K in keyof typeof columns]: K extends "geojson" ? string | null : unknown };

const toSaved = (r: Row): SavedParcel => ({
  id: r.id as string,
  apn: r.apn as string,
  county: r.county as string | null,
  municipality: r.municipality as string | null,
  ownerName: r.ownerName as string | null,
  deededAcres: r.deededAcres == null ? null : Number(r.deededAcres),
  geometry: r.geojson ? JSON.parse(r.geojson) : null,
});

export async function listParcels(farmId: string): Promise<SavedParcel[]> {
  const rows = await db.select(columns).from(parcels).where(eq(parcels.farmId, farmId)).orderBy(asc(parcels.apn));
  return rows.map(toSaved);
}

/** Saves a looked-up parcel to the farm; saving the same parcel again updates it. */
export async function saveParcel(farmId: string, p: ParcelResult): Promise<SavedParcel> {
  const boundary = p.geometry
    ? sql`ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(p.geometry)}), 4326)), 3))`
    : null;
  const values = {
    farmId,
    apn: p.apn,
    state: p.state,
    county: p.county,
    municipality: p.municipality,
    swis: p.swis,
    countyFips: p.countyFips,
    ownerName: p.ownerName,
    deededAcres: p.deededAcres == null ? null : String(p.deededAcres),
    boundary: boundary as unknown as string | null,
    source: p.source,
  };
  const [row] = await db
    .insert(parcels)
    .values(values)
    .onConflictDoUpdate({
      target: [parcels.farmId, parcels.state, parcels.county, parcels.swis, parcels.apn],
      set: {
        municipality: values.municipality,
        ownerName: values.ownerName,
        deededAcres: values.deededAcres,
        boundary: values.boundary,
        source: values.source,
      },
    })
    .returning(columns);
  return toSaved(row);
}
