import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { z } from "zod";
import { createField } from "@/db/fields";
import { listParcels, saveParcel } from "@/db/parcels";
import { providerFor, ParcelLookupError } from "@/lib/parcels";
import { parcelQuery } from "./schemas";

export async function GET() {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  return Response.json({ parcels: await listParcels(farmId) });
}

const addParcel = parcelQuery.extend({
  /** Picks one result when a tax map ID matches parcels in several towns (NY). */
  swis: z.string().trim().max(12).optional(),
  /** When set, also create a field with the parcel's boundary under this name. */
  fieldName: z.string().trim().min(1).max(80).optional(),
});

/**
 * Add a parcel to the farm. The parcel is looked up again on the server so the
 * saved boundary and owner come from the data source, not from the browser.
 */
export async function POST(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const parsed = addParcel.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const q = parsed.data;

  const provider = providerFor(q);
  if (!provider) return Response.json({ error: "Parcel lookup isn't available for that county yet." }, { status: 404 });

  let matches;
  try {
    matches = await provider.findByApn(q.apn, q);
  } catch (e) {
    if (e instanceof ParcelLookupError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
  if (q.swis) matches = matches.filter((m) => m.swis === q.swis);
  if (matches.length === 0) return Response.json({ error: "That parcel was not found." }, { status: 404 });
  if (matches.length > 1)
    return Response.json({ error: "That tax map ID matches more than one parcel. Pick the town." }, { status: 409 });

  const parcel = matches[0];
  const saved = await saveParcel(farmId, parcel);
  const field = q.fieldName && parcel.geometry ? await createField(farmId, q.fieldName, parcel.geometry) : null;
  return Response.json({ parcel: saved, field }, { status: 201 });
}
