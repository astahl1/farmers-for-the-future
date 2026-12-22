import { describe, expect, it } from "vitest";
import { initials, profileSave } from "./profile";

const form = {
  ownerName: " Sam Taylor ",
  email: "Sam@Example.com",
  farmId: "7f0c7f0e-3f58-4f0e-9d0a-0d6a1f6c2b11",
  farmName: "Taylor Road",
  farmType: "dairy",
  legalName: "Taylor Road Farms LLC",
  phone: "585-555-0123",
  street: "12 Taylor Rd",
  street2: "",
  city: "Bath",
  county: "Steuben",
  state: "NY",
  zip: "14810",
};

describe("profileSave", () => {
  it("tidies what was typed and clears blank optional fields", () => {
    expect(profileSave.parse(form)).toMatchObject({ ownerName: "Sam Taylor", email: "sam@example.com", phone: "+15855550123", street2: null });
  });
  it("needs only the names and email", () => {
    const blank = { legalName: "", phone: "", street: "", street2: "", city: "", county: "", state: "", zip: "" };
    expect(profileSave.safeParse({ ...form, ...blank }).success).toBe(true);
    expect(profileSave.safeParse({ ...form, farmName: " " }).success).toBe(false);
  });
  it("rejects a bad ZIP code or state", () => {
    expect(profileSave.safeParse({ ...form, zip: "1481" }).success).toBe(false);
    expect(profileSave.safeParse({ ...form, state: "ZZ" }).success).toBe(false);
  });
});

describe("initials", () => {
  it("uses the first and last names", () => {
    expect(initials("Sam J. Taylor")).toBe("ST");
    expect(initials("sam")).toBe("S");
  });
});
