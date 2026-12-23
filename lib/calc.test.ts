import { describe, expect, it } from "vitest";
import { overlaps, shiftHours, summarize } from "./calc";
import { payPeriod, weekStart } from "./dates";
import { deductions } from "./payroll";
import type { Shift } from "./types";

const shift = (x: Partial<Shift>): Shift => ({
  id: "1", jobId: "a", date: "2026-12-19", start: "17:00", end: "23:30", breakMin: 30, wage: 17.95, tips: 78, tipOut: 0, note: "", ...x,
});

describe("shifts", () => {
  it("counts hours, past midnight too", () => {
    expect(shiftHours(shift({}))).toBe(6);
    expect(shiftHours(shift({ start: "18:00", end: "02:00", breakMin: 0 }))).toBe(8);
  });
  it("adds tips and takes off tip-out", () => {
    expect(summarize([shift({})]).hourly).toBeCloseTo(30.95, 2);
    expect(summarize([shift({ tipOut: 18 })]).hourly).toBeCloseTo(27.95, 2);
  });
  it("finds overlaps across midnight", () => {
    const late = shift({ start: "20:00", end: "02:00" });
    expect(overlaps(late, shift({ date: "2026-12-20", start: "01:00", end: "05:00" }))).toBe(true);
    expect(overlaps(late, shift({ date: "2026-12-20", start: "02:00", end: "05:00" }))).toBe(false);
  });
});

describe("dates", () => {
  it("starts weeks on Monday", () => expect(weekStart("2026-12-20")).toBe("2026-12-14"));
  it("finds pay periods, before the first one too", () => {
    const job = { payFrequency: "biweekly" as const, payStart: "2026-12-14" };
    expect(payPeriod(job, "2026-12-27")).toEqual({ start: "2026-12-14", end: "2026-12-27" });
    expect(payPeriod(job, "2026-12-13")).toEqual({ start: "2026-11-30", end: "2026-12-13" });
    expect(payPeriod({ ...job, payFrequency: "semimonthly" }, "2027-02-20")).toEqual({ start: "2027-02-16", end: "2027-02-28" });
  });
});

describe("deductions", () => {
  it("only takes CPP and EI from a small cheque", () => {
    expect(deductions(269.25, "weekly", "ON", 2026)).toEqual({ cpp: 12.02, ei: 4.39, federal: 0, provincial: 0, net: 252.84 });
  });
  it("uses the new CPP and EI rates in 2027", () => {
    const d = deductions(269.25, "weekly", "ON", 2027);
    expect([d.cpp, d.ei]).toEqual([11.61, 4.42]);
  });
  it("handles an empty cheque", () => expect(deductions(0, "biweekly", "ON", 2026).net).toBe(0));
});
