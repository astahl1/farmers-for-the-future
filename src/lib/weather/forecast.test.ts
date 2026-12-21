import { describe, expect, it } from "vitest";
import { conditionFor, demoForecast, forecastFromOpenMeteo, FORECAST_DAYS, ForecastError } from "./forecast";

describe("forecastFromOpenMeteo", () => {
  it("builds one entry per day and averages soil temperature by day", () => {
    const days = forecastFromOpenMeteo({
      hourly: {
        time: ["2027-05-01T00:00", "2027-05-01T12:00", "2027-05-02T00:00"],
        soil_temperature_6cm: [48, 53, null],
      },
      daily: {
        time: ["2027-05-01", "2027-05-02"],
        weather_code: [61, 0],
        temperature_2m_max: [61.6, 70.2],
        temperature_2m_min: [40.4, 45],
        precipitation_sum: [0.256, 0],
        precipitation_probability_max: [85, null],
        wind_speed_10m_max: [11.7, 5],
        wind_gusts_10m_max: [22.2, 9],
      },
    });
    expect(days).toEqual([
      { date: "2027-05-01", code: 61, highF: 62, lowF: 40, rainIn: 0.26, rainChance: 85, windMph: 12, gustMph: 22, soilF: 51 },
      { date: "2027-05-02", code: 0, highF: 70, lowF: 45, rainIn: 0, rainChance: null, windMph: 5, gustMph: 9, soilF: null },
    ]);
  });

  it("rejects an empty response", () => {
    expect(() => forecastFromOpenMeteo({})).toThrow(ForecastError);
  });
});

describe("conditionFor", () => {
  it("names common WMO codes", () => {
    expect([0, 2, 3, 48, 53, 66, 63, 75, 81, 86, 96].map((c) => conditionFor(c)?.label)).toEqual([
      "Clear", "Partly cloudy", "Cloudy", "Fog", "Drizzle", "Freezing rain", "Rain", "Snow", "Showers", "Snow", "Thunderstorms",
    ]);
    expect(conditionFor(null)).toBeNull();
  });
});

describe("demoForecast", () => {
  it("covers two weeks from the start date and is marked as made up", () => {
    const f = demoForecast("2026-12-25");
    expect(f.demo).toBe(true);
    expect(f.days).toHaveLength(FORECAST_DAYS);
    expect(f.days[0].date).toBe("2026-12-25");
    expect(f.days[13].date).toBe("2027-01-07");
  });
});
