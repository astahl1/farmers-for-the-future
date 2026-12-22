import { saveWeatherZip } from "@/db/weather";
import { parseBody, unauthorized } from "@/lib/api";
import { sessionFarmId } from "@/lib/auth/session";
import { pointForZip, weatherZipSave, ZipLookupError } from "@/lib/weather/zip";

/** PUT /api/forecast/zip { zip } — choose the farm's weather ZIP code; null goes back to the profile's. */
export async function PUT(request: Request) {
  const farmId = await sessionFarmId();
  if (!farmId) return unauthorized();
  const body = await parseBody(request, weatherZipSave);
  if ("error" in body) return body.error;
  const { zip } = body.data;
  try {
    if (zip && !(await pointForZip(zip)))
      return Response.json({ error: `We couldn't find ZIP code ${zip}. If it's only for PO boxes, try one next to it.` }, { status: 400 });
  } catch (e) {
    if (!(e instanceof ZipLookupError)) throw e;
    console.error(e);
    return Response.json({ error: "ZIP codes can't be looked up right now. Try again in a few minutes." }, { status: 502 });
  }
  await saveWeatherZip(farmId, zip);
  return Response.json({ zip });
}
