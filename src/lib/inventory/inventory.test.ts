import { describe, expect, it } from "vitest";
import { equipmentInput, equipmentUpdate, filterEquipment, fitWithin, isJpeg, machineLabel } from "./inventory";
import { applyReading, photoReading, type PhotoReading } from "./reading";

const item = (extra: object) => equipmentInput.parse({ name: "Tractor", category: "tractor", ...extra });

describe("equipment validation", () => {
  it("needs a name and a known type, and turns blanks into null", () => {
    expect(item({ make: "  ", year: null })).toMatchObject({ status: "working", make: null, year: null, value: null });
    expect(equipmentInput.safeParse({ name: " ", category: "tractor" }).success).toBe(false);
    expect(equipmentInput.safeParse({ name: "x", category: "spaceship" }).success).toBe(false);
  });

  it("rejects text where a number belongs", () => {
    expect(equipmentInput.safeParse({ name: "x", category: "tool", hours: "lots" }).success).toBe(false);
    expect(equipmentInput.safeParse({ name: "x", category: "tool", year: 14 }).success).toBe(false);
  });

  it("removes no photos unless asked", () => {
    expect(equipmentUpdate.parse({ name: "x", category: "tool" }).removePhotoIds).toEqual([]);
  });
});

describe("filterEquipment", () => {
  const list = [item({ name: "Big green", make: "John Deere", model: "6150R", year: 2014 }), item({ name: "Grain cart", category: "wagon", serialNumber: "BC-77" })];
  it("matches every word in any order, across fields", () => {
    expect(filterEquipment(list, "2014 deere", "").map((e) => e.name)).toEqual(["Big green"]);
    expect(filterEquipment(list, "bc-77", "").map((e) => e.name)).toEqual(["Grain cart"]);
    expect(filterEquipment(list, "deere cart", "")).toEqual([]);
  });
  it("narrows to one type", () => {
    expect(filterEquipment(list, "", "wagon").map((e) => e.name)).toEqual(["Grain cart"]);
  });
  it("describes a machine from the parts it knows", () => {
    expect(list.map(machineLabel)).toEqual(["2014 John Deere 6150R", ""]);
  });
});

describe("photos", () => {
  it("shrinks to fit and never enlarges", () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(300, 200, 1600)).toEqual({ width: 300, height: 200 });
  });
  it("recognizes a JPEG by its first bytes", () => {
    expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
    expect(isJpeg(new TextEncoder().encode("<html>"))).toBe(false);
  });
});

describe("applyReading", () => {
  const blank = { name: "", category: "", make: "", model: "", year: "", serialNumber: "", hours: "" };
  const reading: PhotoReading = photoReading.parse({
    isEquipment: true,
    name: "John Deere tractor",
    category: "tractor",
    make: "John Deere",
    model: "6150R",
    year: null,
    serialNumber: null,
    hours: 3120.5,
    unsure: ["model", "year"],
  });

  it("fills in what the photo shows and flags only filled-in guesses", () => {
    const r = applyReading(blank, reading, new Set());
    expect(r.form).toEqual({ ...blank, name: "John Deere tractor", category: "tractor", make: "John Deere", model: "6150R", hours: "3120.5" });
    expect(r.check).toEqual(["model"]);
  });

  it("keeps what the farmer typed, even when they cleared a field", () => {
    const r = applyReading({ ...blank, name: "Big green" }, reading, new Set(["name", "model"]));
    expect(r.form).toMatchObject({ name: "Big green", model: "" });
    expect(r.check).toEqual([]);
  });

  it("keeps an earlier photo's detail that the new photos don't show", () => {
    expect(applyReading({ ...blank, serialNumber: "1RW6150" }, reading, new Set()).form.serialNumber).toBe("1RW6150");
  });
});
