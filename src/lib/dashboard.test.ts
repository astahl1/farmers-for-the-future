import { describe, expect, it } from "vitest";
import { DEFAULT_WIDGETS, dashboardUpdate, knownWidgets, moveWidget, WIDGETS } from "./dashboard";

describe("dashboard widgets", () => {
  it("has unique ids", () => {
    expect(new Set(WIDGETS.map((w) => w.id)).size).toBe(WIDGETS.length);
  });

  it("accepts any choice of known widgets, including none", () => {
    expect(dashboardUpdate.safeParse({ widgets: DEFAULT_WIDGETS }).success).toBe(true);
    expect(dashboardUpdate.safeParse({ widgets: [] }).success).toBe(true);
  });

  it("rejects unknown and repeated widgets", () => {
    expect(dashboardUpdate.safeParse({ widgets: ["nope"] }).success).toBe(false);
    expect(dashboardUpdate.safeParse({ widgets: ["costs", "costs"] }).success).toBe(false);
  });

  it("drops saved widgets that no longer exist and keeps the order", () => {
    expect(knownWidgets(["costs", "retired", "weather", "costs"])).toEqual(["costs", "weather"]);
  });

  it("moves a widget and stops at the ends", () => {
    expect(moveWidget(["costs", "weather", "planting"], 1, -1)).toEqual(["weather", "costs", "planting"]);
    expect(moveWidget(["costs", "weather"], 0, 1)).toEqual(["weather", "costs"]);
    expect(moveWidget(["costs", "weather"], 0, -1)).toEqual(["costs", "weather"]);
    expect(moveWidget(["costs", "weather"], 1, 1)).toEqual(["costs", "weather"]);
  });
});
