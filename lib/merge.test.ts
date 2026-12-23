import { describe, expect, it } from "vitest";
import { joinJobs, merge, same } from "./merge";
import type { AppData, Job, Shift } from "./types";

describe("merge", () => {
  const base = { a: { v: 1 }, b: { v: 1 }, c: { v: 1 } };
  it("keeps edits from both devices", () => {
    expect(merge(base, { ...base, a: { v: 2 } }, { ...base, b: { v: 3 }, d: { v: 9 } }))
      .toEqual({ a: { v: 2 }, b: { v: 3 }, c: { v: 1 }, d: { v: 9 } });
  });
  it("passes deletes on, both ways", () => {
    expect(merge(base, { a: base.a, b: base.b }, base)).toEqual({ a: base.a, b: base.b });
    expect(merge(base, base, { a: base.a })).toEqual({ a: base.a });
  });
  it("keeps an edit over a delete", () => {
    expect(merge({ a: { v: 1 } }, {}, { a: { v: 2 } })).toEqual({ a: { v: 2 } });
    expect(merge({ a: { v: 1 } }, { a: { v: 2 } }, {})).toEqual({ a: { v: 2 } });
  });
  it("ignores key order", () => expect(same({ x: 1, y: { a: 1, b: 2 } }, { y: { b: 2, a: 1 }, x: 1 })).toBe(true));
});

describe("joinJobs", () => {
  it("doesn't double a job typed in on both devices", () => {
    const data = (id: string, dates: string[]): AppData => ({
      jobs: [{ id, name: id === "x" ? "cafe one" : "Cafe One" } as Job],
      shifts: dates.map((date) => ({ id: id + date, jobId: id, date, start: "17:00", end: "22:00" }) as Shift),
      stubs: [], clockedIn: null, settings: { province: "ON", weeklyLimit: null },
    });
    const out = joinJobs(data("x", ["2026-12-19", "2026-12-20"]), data("y", ["2026-12-19"]));
    expect(out.jobs).toEqual([]);
    expect(out.shifts.map((s) => [s.jobId, s.date])).toEqual([["y", "2026-12-20"]]);
  });
});
