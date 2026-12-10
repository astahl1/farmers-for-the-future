import area from "@turf/area";
import { z } from "zod";

export const SQ_METERS_PER_ACRE = 4046.8564224;

const position = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).rest(z.number());
const ring = z.array(position).min(4);

export const polygonGeometry = z.discriminatedUnion("type", [
  z.object({ type: z.literal("Polygon"), coordinates: z.array(ring).min(1) }),
  z.object({ type: z.literal("MultiPolygon"), coordinates: z.array(z.array(ring).min(1)).min(1) }),
]);

export type PolygonGeometry = z.infer<typeof polygonGeometry>;

/** Acres of a polygon on the ground (geodesic), for showing a live figure while drawing. */
export function acresOf(geometry: PolygonGeometry): number {
  return area({ type: "Feature", properties: {}, geometry }) / SQ_METERS_PER_ACRE;
}
