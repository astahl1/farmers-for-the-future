import { describe, expect, it } from "vitest";
import { addDays, averageMilk, dairyRateSave, feedMargin, herdCountSave, herdTotal, latestQuality, milkByDay, milkSave, overlaps, perCow, recentMargins, weekOfMilk, type DairyRate, type MilkRecord } from "./herd";

const record = (recordedOn: string, pounds: number, extra: Partial<MilkRecord> = {}): MilkRecord => ({
  id: recordedOn,
  recordedOn,
  days: 1,
  pounds,
  cowsMilked: 100,
  fatPct: null,
  proteinPct: null,
  scc: null,
  ...extra,
});

describe("milk averages", () => {
  it("spreads a pickup over the days it covers", () => {
    const days = milkByDay([record("2026-05-04", 16_000, { days: 2 })], "2026-05-04", 3);
    expect(days.map((d) => d.pounds)).toEqual([null, 8000, 8000]);
    expect(days[0].date).toBe("2026-05-02");
  });

  it("clips a pickup at either end of the window", () => {
    const r = record("2026-05-04", 16_000, { days: 2 });
    expect(milkByDay([r], "2026-05-03", 2).map((d) => d.pounds)).toEqual([null, 8000]);
    expect(milkByDay([r], "2026-05-05", 2).map((d) => d.pounds)).toEqual([8000, null]);
    expect(milkByDay([r], "2026-05-20", 2).map((d) => d.pounds)).toEqual([null, null]);
  });

  it("leaves unrecorded days out of the average and weights by cows", () => {
    const days = milkByDay([record("2026-05-04", 8000), record("2026-05-02", 3000, { cowsMilked: 50 })], "2026-05-04", 7);
    expect(averageMilk(days)).toEqual({ poundsPerDay: 5500, poundsPerCow: 11_000 / 150, daysRecorded: 2 });
    expect(averageMilk([])).toBeNull();
  });

  it("compares the latest 7 days with the 7 before", () => {
    const records = Array.from({ length: 14 }, (_, i) => record(addDays("2026-05-14", -i), i < 7 ? 8000 : 7500));
    const week = weekOfMilk(records)!;
    expect(week.end).toBe("2026-05-14");
    expect(week.now.poundsPerDay).toBe(8000);
    expect(week.before!.poundsPerDay).toBe(7500);
    expect(weekOfMilk(records.slice(0, 3))!.before).toBeNull();
    expect(weekOfMilk([])).toBeNull();
  });

  it("works out milk per cow per day", () => {
    expect(perCow({ pounds: 16_000, days: 2, cowsMilked: 100 })).toBe(80);
  });
});

describe("overlaps", () => {
  it("catches a pickup that covers a day already recorded", () => {
    const pickup = { recordedOn: "2026-05-04", days: 2 };
    expect(overlaps(pickup, { recordedOn: "2026-05-03", days: 1 })).toBe(true);
    expect(overlaps(pickup, { recordedOn: "2026-05-06", days: 3 })).toBe(true);
    expect(overlaps(pickup, { recordedOn: "2026-05-02", days: 2 })).toBe(false);
    expect(overlaps(pickup, { recordedOn: "2026-05-06", days: 2 })).toBe(false);
  });
});

describe("latestQuality", () => {
  it("takes the newest result of each kind", () => {
    const q = latestQuality([record("2026-05-02", 1, { fatPct: 4.1, scc: 210 }), record("2026-05-04", 1, { fatPct: 4.3 })]);
    expect(q).toEqual({ fat: { value: 4.3, on: "2026-05-04" }, protein: null, scc: { value: 210, on: "2026-05-02" } });
  });
});

describe("milkSave", () => {
  const good = { recordedOn: "2026-05-04", days: "2", pounds: "16000", cowsMilked: "100", fatPct: "4.25", proteinPct: "", scc: "" };

  it("reads form text, with blank tests as null", () => {
    expect(milkSave.parse(good)).toEqual({ recordedOn: "2026-05-04", days: 2, pounds: 16_000, cowsMilked: 100, fatPct: 4.25, proteinPct: null, scc: null });
  });

  it("doesn't need the milk test", () => {
    expect(milkSave.parse({ recordedOn: "2026-05-04", days: 1, pounds: 8000, cowsMilked: 100 })).toMatchObject({ fatPct: null, proteinPct: null, scc: null });
  });

  it("reads a cell count typed in full or in thousands", () => {
    expect(milkSave.parse({ ...good, scc: "180" }).scc).toBe(180);
    expect(milkSave.parse({ ...good, scc: "180000" }).scc).toBe(180);
  });

  it.each([
    { pounds: "" },
    { pounds: null },
    { cowsMilked: "0" },
    { days: "8" },
    { fatPct: "42" },
    { scc: "0" },
    { recordedOn: "2026-02-31" },
    { recordedOn: "2099-01-01" },
  ])("rejects %o", (bad) => {
    expect(milkSave.safeParse({ ...good, ...bad }).success).toBe(false);
  });
});

describe("herdCountSave", () => {
  it("counts blanks as none and adds up the herd", () => {
    const count = herdCountSave.parse({ countedOn: "2026-05-04", milking: "100", dry: "15", heifers: "40", calves: "" });
    expect(count.calves).toBe(0);
    expect(herdTotal(count)).toBe(155);
  });

  it("rejects negative and part animals", () => {
    const base = { countedOn: "2026-05-04", milking: 1, dry: 0, heifers: 0, calves: 0 };
    expect(herdCountSave.safeParse({ ...base, dry: -1 }).success).toBe(false);
    expect(herdCountSave.safeParse({ ...base, dry: 1.5 }).success).toBe(false);
  });
});

describe("milk income less feed", () => {
  const rate = (startsOn: string, milkPrice: number, feedCost: number): DairyRate => ({ id: startsOn, startsOn, milkPrice, feedCost });

  it("takes feed off milk income, per cow and for the herd", () => {
    const m = feedMargin(milkByDay([record("2026-05-04", 16_000, { days: 2 })], "2026-05-04", 2), [rate("2026-01-01", 20, 7)])!;
    expect(m).toEqual({ milkPerCow: 16, feedPerCow: 7, marginPerCow: 9, total: 1800, daysCounted: 2 });
  });

  it("uses the prices in force each day and skips days before the first", () => {
    const days = milkByDay([record("2026-05-02", 8000), record("2026-05-03", 8000), record("2026-05-04", 8000)], "2026-05-04", 3);
    const m = feedMargin(days, [rate("2026-05-04", 25, 8), rate("2026-05-03", 20, 7)])!;
    expect(m.daysCounted).toBe(2);
    expect(m.total).toBe(900 + 1200);
    expect(feedMargin(days, [rate("2026-06-01", 20, 7)])).toBeNull();
    expect(feedMargin(days, [])).toBeNull();
  });

  it("can be a loss", () => {
    expect(feedMargin(milkByDay([record("2026-05-04", 2000)], "2026-05-04", 1), [rate("2026-01-01", 15, 8)])!.marginPerCow).toBe(-5);
  });

  it("splits the latest 7 days from the 7 before", () => {
    const records = Array.from({ length: 30 }, (_, i) => record(addDays("2026-05-30", -i), i < 7 ? 8000 : 7000));
    const m = recentMargins(records, [rate("2026-01-01", 20, 7)])!;
    expect([m.week.marginPerCow, m.before!.marginPerCow, m.month.daysCounted]).toEqual([9, 7, 30]);
    expect(recentMargins([], [])).toBeNull();
  });

  it("needs both a price and a feed cost", () => {
    const good = { startsOn: "2026-05-04", milkPrice: "21.50", feedCost: "7.25" };
    expect(dairyRateSave.parse(good)).toEqual({ startsOn: "2026-05-04", milkPrice: 21.5, feedCost: 7.25 });
    expect(dairyRateSave.safeParse({ ...good, feedCost: "" }).success).toBe(false);
    expect(dairyRateSave.safeParse({ ...good, milkPrice: "2150" }).success).toBe(false);
  });
});
