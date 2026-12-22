import { farmCenter } from "@/db/fields";
import { farmZips } from "@/db/weather";
import { pointForZip, zipAt, type Point } from "./zip";

/** What the forecast is for. */
export interface ForecastPlace {
  /** Null when only the fields' location is known. */
  zip: string | null;
  /** Chosen on the weather widget, from the farm's profile, or the middle of the fields. */
  from: "chosen" | "profile" | "fields";
  /** The farm's ZIP code, when it couldn't be used and the fields' location was. */
  unusedZip: string | null;
  /** The ZIP code in the farm's profile. */
  profileZip: string | null;
}

/**
 * Where to forecast for: the ZIP code chosen on the widget, else the profile's,
 * else the middle of the farm's fields. The ZIP code given is always the one
 * the point is in. The point is null when the farm has none of these.
 */
export async function forecastPlace(farmId: string): Promise<{ point: Point | null; place: ForecastPlace }> {
  const { chosen, profile } = await farmZips(farmId);
  const wanted = chosen ?? profile;
  const quietly = <T>(lookup: Promise<T | null>) =>
    lookup.catch((e) => {
      console.error(e);
      return null;
    });
  if (wanted) {
    const point = await quietly(pointForZip(wanted));
    if (point) return { point, place: { zip: wanted, from: chosen ? "chosen" : "profile", unusedZip: null, profileZip: profile } };
  }
  const point = await farmCenter(farmId);
  const zip = point && (await quietly(zipAt(point)));
  return { point, place: { zip, from: "fields", unusedZip: wanted, profileZip: profile } };
}
