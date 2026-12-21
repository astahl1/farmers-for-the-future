import { describe, expect, it } from "vitest";
import { dueLabel, needsAssigning, taskCreate, taskUpdate, type Priority } from "./tasks";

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
