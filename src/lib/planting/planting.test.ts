import { describe, expect, it } from "vitest";
import { recommend, ruleFor, type DailyWeather } from "./rules";
import { dailyFromOpenMeteo, demoWeather } from "./weather";

const corn = ruleFor("Corn")!;
const soy = ruleFor("Soybeans")!;

/** 3 past days + today + 7 forecast days starting May 2, with soil temps given per day. */
function days(soil: number[], extra: Partial<DailyWeather>[] = []): DailyWeather[] {
  return soil.map((s, i) => ({
    date: `2027-05-${String(2 + i).padStart(2, "0")}`,
    soilF: s,
    airMinF: s - 8,
    airMaxF: s + 15,
    rainIn: 0,
    rainChance: 10,
    ...extra[i],
  }));
}
const TODAY = 3;

describe("recommend", () => {
  it("says plant when soil is warm today and stays warm", () => {
    const r = recommend(corn, days([48, 49, 50, 51, 52, 52, 53, 54, 55, 55, 56]), TODAY);
    expect(r.status).toBe("plant");
    expect(r.reason).toContain("51°F");
  });

  it("gives the first ready date when soil is warming", () => {
    const r = recommend(soy, days([48, 49, 50, 51, 52, 53, 54, 55, 56, 56, 57]), TODAY);
    expect(r.status).toBe("soon");
    expect(r.readyOn).toBe("2027-05-08");
    expect(r.headline).toBe("Likely ready Sat, May 8");
  });

  it("waits after heavy rain", () => {
    const r = recommend(corn, days([55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55], [{}, { rainIn: 0.5 }, { rainIn: 0.4 }]), TODAY);
    expect(r).toMatchObject({ status: "wait", headline: "Too wet" });
  });

  it("waits when heavy rain is forecast", () => {
    const r = recommend(corn, days([55, 55, 55, 55, 55, 55, 55, 55, 55, 55, 55], [{}, {}, {}, { rainIn: 0.3 }, { rainIn: 0.6 }]), TODAY);
    expect(r.headline).toBe("Heavy rain coming");
  });

  it("waits for a cold snap in the next 3 days", () => {
    const r = recommend(corn, days([52, 52, 52, 52, 52, 43, 52, 52, 52, 52, 52]), TODAY);
    expect(r).toMatchObject({ status: "wait", headline: "Cold snap coming" });
    expect(r.reason).toContain("Fri, May 7");
  });

  it("waits for a frost even if soil is warm", () => {
    const r = recommend(corn, days([52, 52, 52, 52, 52, 52, 52, 52, 52, 52, 52], [{}, {}, {}, {}, { airMinF: 27 }]), TODAY);
    expect(r.reason).toContain("frost (27°F)");
  });

  it("waits when the forecast never warms up", () => {
    expect(recommend(corn, days([42, 42, 43, 43, 44, 44, 45, 45, 46, 46, 47]), TODAY).headline).toBe("Soil too cold");
  });

  it("is out of season in December and after the window", () => {
    const dec = days([30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]).map((d, i) => ({ ...d, date: `2026-12-${10 + i}` }));
    expect(recommend(corn, dec, TODAY)).toMatchObject({ status: "season", headline: "Not planting season yet" });
    const july = dec.map((d, i) => ({ ...d, date: `2027-07-${10 + i}`, soilF: 70 }));
    expect(recommend(corn, july, TODAY).headline).toBe("Past the usual planting window");
  });

  it("only checks wetness for winter wheat in its fall window", () => {
    const sept = days([60, 60, 60, 60, 60, 60, 60, 60, 60, 60, 60]).map((d, i) => ({ ...d, date: `2027-09-${21 + i}` }));
    expect(recommend(ruleFor("Wheat")!, sept, TODAY).status).toBe("plant");
  });
});

describe("weather", () => {
  it("averages hourly soil temperature per local day", () => {
    const rows = dailyFromOpenMeteo({
      hourly: { time: ["2027-05-01T00:00", "2027-05-01T12:00", "2027-05-02T00:00"], soil_temperature_6cm: [48, 52, null] },
      daily: {
        time: ["2027-05-01", "2027-05-02"],
        temperature_2m_min: [40.04, 41],
        temperature_2m_max: [65, 66],
        precipitation_sum: [0.123, 0],
        precipitation_probability_max: [40, 5],
      },
    });
    expect(rows[0]).toEqual({ date: "2027-05-01", soilF: 50, airMinF: 40, airMaxF: 65, rainIn: 0.12, rainChance: 40 });
    expect(rows[1].soilF).toBeNull();
  });

  it("rejects an empty response", () => {
    expect(() => dailyFromOpenMeteo({})).toThrow();
  });

  it("demo weather is in the corn window with today at index 3", () => {
    const w = demoWeather(42.85, -77.2);
    expect(w.days[w.today].date).toBe("2027-05-04");
    expect(w.days).toHaveLength(11);
  });
});
