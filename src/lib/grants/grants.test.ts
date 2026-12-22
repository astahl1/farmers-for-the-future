import { describe, expect, it } from "vitest";
import { PROGRAMS } from "./catalog";
import { decodeEntities, federalFromGrantsGov, GrantsGovError } from "./federal";
import { canApplyNow, deadlineLabel, fitNotes, grantStatus, isStale, matchesSearch, ruledOut, sortPrograms, windowLabel, type GrantProgram } from "./programs";

const program = (over: Partial<GrantProgram>): GrantProgram => ({
  id: "x",
  name: "X",
  agency: "A",
  topic: "energy",
  amount: "",
  summary: "",
  who: "",
  how: "",
  window: "rolling",
  url: "https://example.gov",
  checkedOn: "2026-12-22",
  ...over,
});

describe("the program list", () => {
  it("has unique ids, https links and real dates", () => {
    expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(PROGRAMS.length);
    const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d).toISOString().startsWith(d);
    for (const p of PROGRAMS) {
      expect(p.url).toMatch(/^https:\/\//);
      expect(isDate(p.checkedOn)).toBe(true);
      if (typeof p.window === "string") continue;
      expect(isDate(p.window.closes)).toBe(true);
      if (p.window.opens) expect(p.window.opens < p.window.closes).toBe(true);
    }
  });
});

describe("grant windows", () => {
  const window = { opens: "2027-01-10", closes: "2027-01-31" };

  it("is open from the first day through the deadline", () => {
    expect(grantStatus({ window }, "2027-01-09")).toBe("upcoming");
    expect(grantStatus({ window }, "2027-01-10")).toBe("open");
    expect(grantStatus({ window }, "2027-01-31")).toBe("open");
    expect(grantStatus({ window }, "2027-02-01")).toBe("closed");
  });

  it("says when it closes and flags near deadlines", () => {
    expect(deadlineLabel("2027-01-31", "2026-12-22")).toEqual({ text: "Closes Jan 31, 2027 (40 days left)", soon: true });
    expect(deadlineLabel("2027-04-20", "2026-12-22").soon).toBe(false);
    expect(deadlineLabel("2027-01-31", "2027-01-31").text).toBe("Closes Jan 31, 2027 (today)");
    expect(windowLabel({ window }, "2027-02-01")).toEqual({ text: "Closed Jan 31, 2027", soon: false });
    expect(windowLabel({ window }, "2027-01-01").text).toBe("Opens Jan 10, 2027");
  });

  it("sorts by deadline, then all-year programs, then closed ones", () => {
    const list = [
      program({ id: "closed", window: "closed" }),
      program({ id: "rolling" }),
      program({ id: "march", window: { closes: "2027-03-15" } }),
      program({ id: "past", window: { closes: "2026-05-01" } }),
      program({ id: "january", window: { closes: "2027-01-31" } }),
    ];
    const sorted = sortPrograms(list, "2026-12-22");
    expect(sorted.map((p) => p.id)).toEqual(["january", "march", "rolling", "past", "closed"]);
    expect(sorted.filter((p) => canApplyNow(p, "2026-12-22"))).toHaveLength(3);
  });

  it("flags details checked over two months ago", () => {
    expect(isStale("2026-12-01", "2027-01-30")).toBe(false);
    expect(isStale("2026-12-01", "2027-01-31")).toBe(true);
  });
});

describe("fit with the farm's records", () => {
  it("rules out farms over the acre limit, and says nothing with no fields mapped", () => {
    const p = program({ maxAcres: 250 });
    expect(fitNotes(p, { acres: 312.4, crops: [] })).toEqual([{ ok: false, text: "Your mapped fields total 312 acres, over the 250-acre limit." }]);
    expect(ruledOut(p, { acres: 250, crops: [] })).toBe(false);
    expect(fitNotes(p, { acres: 0, crops: [] })).toEqual([]);
  });

  it("names the farm's crops a program covers", () => {
    const p = program({ crops: ["Corn", "Soybeans"], cropNote: "Needs base acres." });
    expect(fitNotes(p, { acres: 10, crops: ["Corn", "Hay", "Soybeans"] })[0].text).toBe("Covers your corn and soybeans. Needs base acres.");
    expect(fitNotes(p, { acres: 10, crops: ["Hay"] })).toEqual([]);
  });
});

it("searches for every word, in any order", () => {
  expect(matchesSearch("Cover crops and solar", "SOLAR cover")).toBe(true);
  expect(matchesSearch("Cover crops", "cover solar")).toBe(false);
  expect(matchesSearch("Cover crops", "")).toBe(true);
});

describe("Grants.gov results", () => {
  const hit = (over: object) => ({ id: "1", number: "N", title: "T", agencyCode: "USDA-RBCS", agency: "RBCS", openDate: "12/01/2026", closeDate: "", oppStatus: "posted", ...over });
  const answer = (...oppHits: object[]) => ({ errorcode: 0, msg: "Webservice Succeeds", data: { hitCount: oppHits.length, oppHits } });

  it("reads dates and titles, drops closed and overseas grants, and sorts by deadline", () => {
    const grants = federalFromGrantsGov(
      answer(
        hit({ id: "1", title: "Undated" }),
        hit({ id: "2", title: "Food &amp; Farm &#8211; 2027", closeDate: "02/15/2027" }),
        hit({ id: "3", closeDate: "12/01/2026" }),
        hit({ id: "4", closeDate: "03/01/2027", agencyCode: "USDA-FAS" }),
        hit({ id: 5, closeDate: "01/05/2027", oppStatus: "forecasted" }),
      ),
      "2026-12-22",
    );
    expect(grants.map((g) => [g.id, g.closes, g.forecast])).toEqual([
      ["5", "2027-01-05", true],
      ["2", "2027-02-15", false],
      ["1", null, false],
    ]);
    expect(grants[1].title).toBe("Food & Farm – 2027");
    expect(grants[1].url).toBe("https://www.grants.gov/search-results-detail/2");
  });

  it("rejects errors and unexpected answers", () => {
    expect(() => federalFromGrantsGov({ errorcode: 1, data: { oppHits: [] } }, "2026-12-22")).toThrow(GrantsGovError);
    expect(() => federalFromGrantsGov(null, "2026-12-22")).toThrow(GrantsGovError);
  });

  it("leaves unknown entities alone", () => {
    expect(decodeEntities("A &bogus; B")).toBe("A &bogus; B");
  });
});
