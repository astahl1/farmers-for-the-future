import type { ArcGisCountyConfig } from "./arcgis";

/**
 * Counties whose free public parcel layer we query directly instead of a paid
 * nationwide provider. Add an entry per county: find the layer in the county's
 * GIS portal (look for an ArcGIS REST URL ending in /FeatureServer/0 or
 * /MapServer/0) and the field that holds the tax map ID.
 */
export const COUNTY_LAYERS: ArcGisCountyConfig[] = [];
