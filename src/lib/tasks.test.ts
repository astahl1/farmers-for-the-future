import { describe, expect, it } from "vitest";
import {
  dueLabel,
  expiryLabel,
  formatPhone,
  needsAssigning,
  normalizePhone,
  smsLink,
  taskCreate,
  taskMessage,
  taskUpdate,
  workerSave,
  type Priority,
} from "./tasks";

const task = (id: string, priority: Priority, dueOn: string | null = null, extra = {}) => ({
  id,
  priority,
  dueOn,
  createdAt: "2027-05-01T12:00:00.000Z",
  doneAt: null as string | null,
  workerId: null as string | null,
  ...extra,
});

describe("needsAssigning", () => {
  it("puts the highest priority first, then the earliest due date, undated last", () => {
    const list = [
      task("low", "low", "2027-05-01"),
      task("normal-undated", "normal"),
      task("normal-late", "normal", "2027-05-20"),
      task("normal-soon", "normal", "2027-05-04"),
      task("urgent", "urgent"),
      task("high", "high"),
    ];
    expect(needsAssigning(list).map((t) => t.id)).toEqual(["urgent", "high", "normal-soon", "normal-late", "normal-undated", "low"]);
  });

  it("leaves out assigned and finished tasks", () => {
    const list = [
      task("open", "low"),
      task("assigned", "urgent", null, { workerId: "w" }),
      task("done", "urgent", null, { doneAt: "2027-05-02T12:00:00.000Z" }),
    ];
    expect(needsAssigning(list).map((t) => t.id)).toEqual(["open"]);
  });
});

describe("dueLabel", () => {
  it("describes the date relative to today", () => {
    expect(dueLabel("2027-05-03", "2027-05-04")).toEqual({ text: "Overdue, May 3", overdue: true });
    expect(dueLabel("2027-05-04", "2027-05-04").text).toBe("Due today");
    expect(dueLabel("2027-05-05", "2027-05-04").text).toBe("Due tomorrow");
    expect(dueLabel("2027-05-07", "2027-05-04").text).toBe("Due Fri, May 7");
    expect(dueLabel("2027-01-04", "2026-12-21").text).toBe("Due Mon, Jan 4, 2027");
  });
});

describe("task validation", () => {
  it("defaults to normal priority and requires a title", () => {
    expect(taskCreate.parse({ title: " Fix fence " })).toMatchObject({ title: "Fix fence", priority: "normal" });
    expect(taskCreate.safeParse({ title: "  " }).success).toBe(false);
    expect(taskCreate.safeParse({ title: "x", priority: "asap" }).success).toBe(false);
  });

  it("tells clearing a worker apart from leaving it alone", () => {
    expect(taskUpdate.parse({ workerId: null })).toEqual({ workerId: null });
    expect(taskUpdate.parse({ done: true })).toEqual({ done: true });
  });
});

describe("workers", () => {
  it("stores phone numbers in one form, however they are typed", () => {
    for (const typed of ["585-555-0123", "(585) 555 0123", "+1 585.555.0123", "15855550123"]) expect(normalizePhone(typed)).toBe("+15855550123");
    for (const bad of ["555-0123", "585-555-01234", "185-555-0123", "585-555-0123 x4", "+44 20 7946 0958"]) expect(normalizePhone(bad)).toBeNull();
    expect(formatPhone("+15855550123")).toBe("(585) 555-0123");
  });

  it("takes blank contact details as none and rejects bad ones", () => {
    const base = { name: "Sam", phone: "", email: " ", smsConsent: false, certifications: [{ name: "CDL", number: "", expiresOn: null }] };
    expect(workerSave.parse(base)).toMatchObject({ phone: null, email: null, certifications: [{ name: "CDL", number: null, expiresOn: null }] });
    expect(workerSave.safeParse({ ...base, phone: "12345" }).error?.issues[0].message).toBe("Enter a 10-digit US phone number.");
    expect(workerSave.safeParse({ ...base, email: "sam@" }).success).toBe(false);
    expect(workerSave.safeParse({ ...base, certifications: [{ name: "", number: null, expiresOn: null }] }).success).toBe(false);
  });

  it("flags certifications that have run out or soon will", () => {
    expect(expiryLabel(null, "2027-05-04")).toBeNull();
    expect(expiryLabel("2027-05-03", "2027-05-04")).toEqual({ text: "Expired May 3, 2027", alert: "expired" });
    expect(expiryLabel("2027-05-04", "2027-05-04")?.alert).toBe("soon");
    expect(expiryLabel("2027-07-03", "2027-05-04")?.alert).toBe("soon");
    expect(expiryLabel("2027-07-04", "2027-05-04")?.alert).toBeNull();
  });

  it("writes a job as a text message", () => {
    const body = taskMessage({ title: "Haul hay", priority: "high", dueOn: "2027-05-05", fieldName: "North & east", notes: null });
    expect(body).toBe("Haul hay\nField: North & east\nDue Wed, May 5\nPriority: high");
    expect(smsLink("+15855550123", "a & b")).toBe("sms:+15855550123?&body=a%20%26%20b");
  });
});
