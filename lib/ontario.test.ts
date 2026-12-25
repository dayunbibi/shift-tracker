import { describe, expect, it } from "vitest";
import { extraPay, grossPay, holidayPay, holidays, splitHours } from "./ontario";
import { emptyData } from "./store";
import type { Job, Shift } from "./types";

const job: Job = {
  id: "a", name: "Cafe", wage: 20, getsTips: false, tipsPaid: "direct", vacationPay: false,
  payFrequency: "biweekly", payStart: "2026-12-13", archived: false,
};
let n = 0;
const shift = (date: string, start: string, end: string, x: Partial<Shift> = {}): Shift => ({
  id: String(++n), jobId: "a", date, start, end, breakMin: 0, wage: 20, tips: null, tipOut: 0, note: "", ...x,
});
const hours = (j: Job, s: Shift[]) => {
  const all = [...splitHours(j, s).values()];
  return [all.reduce((t, h) => t + h.regular, 0), all.reduce((t, h) => t + h.overtime, 0), all.reduce((t, h) => t + h.holiday, 0)];
};

it("knows the nine holidays", () => {
  expect(Object.keys(holidays(2026)).sort()).toEqual([
    "2026-01-01", "2026-02-16", "2026-04-03", "2026-05-18", "2026-07-01", "2026-09-07", "2026-10-12", "2026-12-25", "2026-12-26"]);
  expect(Object.keys(holidays(2027)).sort()).toEqual([
    "2027-01-01", "2027-02-15", "2027-03-26", "2027-05-24", "2027-07-01", "2027-09-06", "2027-10-11", "2027-12-25", "2027-12-26"]);
});

describe("overtime", () => {
  const days = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"];
  it("starts after 44 hours in a week", () => {
    expect(hours(job, days.map((d) => shift(d, "09:00", "19:00")))).toEqual([44, 6, 0]);
    expect(hours(job, days.slice(0, 4).map((d) => shift(d, "09:00", "20:00")))).toEqual([44, 0, 0]);
  });
  it("starts over each week and for each job", () => {
    expect(hours(job, [...days, "2026-11-08"].map((d) => shift(d, "09:00", "17:00")))).toEqual([48, 0, 0]);
    const two = [...days.map((d) => shift(d, "09:00", "14:00")), ...days.map((d) => shift(d, "15:00", "20:00", { jobId: "b" }))];
    const pay = extraPay({ ...emptyData, jobs: [job, { ...job, id: "b" }], shifts: two });
    expect(Object.values(pay).every((x) => x === 0)).toBe(true);
  });
});

describe("holidays", () => {
  it("pays 1.5x only for hours on the holiday", () => {
    expect(hours(job, [shift("2026-12-24", "20:00", "02:00")])).toEqual([4, 0, 2]);
    expect(hours(job, [shift("2026-12-25", "20:00", "02:00")])).toEqual([0, 0, 6]);
    expect(hours(job, [shift("2026-12-26", "20:00", "02:00")])).toEqual([2, 0, 4]);
  });
  it("keeps holiday hours out of the 44", () => {
    const week = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-25"].map((d) => shift(d, "09:00", "20:00"));
    expect(hours(job, week)).toEqual([44, 0, 11]);
  });
  it("divides four weeks of regular wages by 20", () => {
    const past = ["2026-11-22", "2026-11-30", "2026-12-07", "2026-12-14"].map((d) => shift(d, "10:00", "15:00"));
    const other = [shift("2026-11-21", "10:00", "15:00"), shift("2026-12-20", "10:00", "15:00")]; // outside the four weeks
    expect(holidayPay(job, [...past, ...other], "2026-12-25")).toBe(20);
    expect(holidayPay({ ...job, vacationPay: true }, past, "2026-12-25")).toBe(20.8);
    expect(holidayPay({ ...job, holidays: { "2026-12-25": "later" } }, past, "2026-12-25")).toBe(0);
  });
  it("adds it all up on the cheque", () => {
    const s = [...["2026-11-22", "2026-11-30", "2026-12-07", "2026-12-14"].map((d) => shift(d, "10:00", "15:00")), shift("2026-12-25", "10:00", "15:00")];
    const period = { start: "2026-12-13", end: "2026-12-26" };
    expect(grossPay(job, s, period, "2026-12-25", true).total).toBe(100 + 150 + 20);
    expect(grossPay({ ...job, holidays: { "2026-12-25": "later" } }, s, period, "2026-12-25", true).total).toBe(200);
    expect(grossPay({ ...job, holidays: { "2026-12-25": "none" } }, s, period, "2026-12-25", true).total).toBe(250);
    expect(grossPay(job, s, period, "2026-12-25", false).total).toBe(200);
  });
});
