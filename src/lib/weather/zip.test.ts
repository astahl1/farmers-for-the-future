import { describe, expect, it } from "vitest";
import { pointFromTigerweb, weatherZipSave, zipFromTigerweb } from "./zip";

// A real answer for Clifton Springs, NY (2026-12-22).
const clifton = { features: [{ attributes: { ZCTA5: "14432", INTPTLAT: "+42.9556690", INTPTLON: "-077.1407530" } }] };
const none = { features: [] };
const border = { features: [...clifton.features, { attributes: { ZCTA5: "14456" } }] };

describe("ZIP code lookup", () => {
  it("reads the ZIP code and its point", () => {
    expect(zipFromTigerweb(clifton)).toBe("14432");
    expect(pointFromTigerweb(clifton)).toEqual({ lat: 42.955669, lon: -77.140753 });
  });

  it("gives nothing unless there is exactly one area", () => {
    for (const answer of [none, border]) {
      expect(zipFromTigerweb(answer)).toBeNull();
      expect(pointFromTigerweb(answer)).toBeNull();
    }
  });

  it("treats an error answer as a failure, so it isn't remembered", () => {
    expect(() => zipFromTigerweb({ error: { message: "busy" } })).toThrow();
    expect(() => pointFromTigerweb({ error: { message: "busy" } })).toThrow();
  });
});

describe("weatherZipSave", () => {
  it("takes five digits, or null to go back to the profile's ZIP code", () => {
    expect(weatherZipSave.parse({ zip: " 06390 " })).toEqual({ zip: "06390" });
    expect(weatherZipSave.parse({ zip: null })).toEqual({ zip: null });
    for (const zip of ["", "1443", "14432-1234", "abcde"]) expect(weatherZipSave.safeParse({ zip }).success).toBe(false);
  });
});
