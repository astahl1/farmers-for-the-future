import { unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { providerFor, ParcelLookupError } from "@/lib/parcels";
import { acresOf } from "@/lib/geo";
import { parcelQuery } from "../schemas";

/** Look up tax parcels by tax map ID without saving anything. */
export async function POST(request: Request) {
  if (!(await sessionFarmId())) return unauthorized();
  const parsed = parcelQuery.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message }, { status: 400 });
  const q = parsed.data;

  const provider = providerFor(q);
  if (!provider) {
    return Response.json(
      { error: `Parcel lookup isn't available for ${q.county} County, ${q.state} yet. You can draw the field on the map instead.` },
      { status: 404 },
    );
  }
  try {
    const found = await provider.findByApn(q.apn, q);
    const parcels = found.map((p) => ({ ...p, mappedAcres: p.geometry ? Math.round(acresOf(p.geometry) * 10) / 10 : null }));
    return Response.json({ source: provider.name, parcels });
  } catch (e) {
    if (e instanceof ParcelLookupError) return Response.json({ error: e.message }, { status: e.status });
    console.error("parcel lookup failed", e);
    return Response.json({ error: "The parcel map could not be reached. Try again in a minute." }, { status: 502 });
  }
}
