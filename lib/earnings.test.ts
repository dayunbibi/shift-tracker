import { expect, it } from "vitest";
import { dateRange } from "./dates";
import { earnings, liveEarnings } from "./earnings";
import { deductions } from "./payroll";
import { emptyData } from "./store";
import type { Job, Shift } from "./types";

const job: Job = {
  id: "a", name: "Cafe", wage: 20, getsTips: true, tipsPaid: "direct", vacationPay: false,
  payFrequency: "biweekly", payStart: "2026-11-02", archived: false,
};
const shift = (id: string, date: string, tips = 0, jobId = "a"): Shift => ({
  id, jobId, date, start: "09:00", end: "19:00", breakMin: 0, wage: 20, tips, tipOut: 0, note: "",
});
const data = { ...emptyData, jobs: [job] };

it("adds wages and tips in the range only", () => {
  const s = [shift("1", "2026-10-31"), shift("2", "2026-11-03", 50), shift("3", "2026-11-28", 30)];
  const nov = earnings(data, [job], s, dateRange("month", "2026-11-28", 0), "2026-11-28");
  expect(nov).toMatchObject({ pay: 400, tips: 80, total: 480, hours: 20 });
  expect(earnings(data, [job], s, dateRange("year", "2026-11-28", 0), "2026-11-28").total).toBe(680);
});
it("takes tax off each cheque, not off cash tips", () => {
  const s = [1, 2, 3, 4, 5].map((d) => shift(String(d), `2026-11-0${d + 1}`, 10));
  const out = earnings(data, [job], s, { start: "2026-11-01", end: "2026-11-30" }, "2026-11-30");
  const gross = 44 * 20 + 6 * 30;
  expect(out.total).toBe(gross + 50);
  expect(out.afterTax).toBeCloseTo(deductions(gross, "biweekly", "ON", 2026).net + 50, 2);
});
it("matches when a pay period is cut by the month", () => {
  const s = [shift("1", "2026-11-30"), shift("2", "2026-12-01")]; // both in Nov 30 - Dec 13
  const all = earnings(data, [job], s, { start: "2026-11-01", end: "2026-12-31" }, "2026-12-20");
  const nov = earnings(data, [job], s, { start: "2026-11-01", end: "2026-11-30" }, "2026-12-20");
  const dec = earnings(data, [job], s, { start: "2026-12-01", end: "2026-12-31" }, "2026-12-20");
  expect(nov.afterTax + dec.afterTax).toBeCloseTo(all.afterTax, 1);
});
it("counts up while clocked in", () => {
  const at = new Date(2026, 10, 10, 17, 0);
  const on = { ...data, clockedIn: { jobId: "a", at: at.toISOString() } };
  expect(liveEarnings(on, at.getTime() + 2 * 3600000)).toBeCloseTo(40, 5);
  const xmas = new Date(2026, 11, 25, 17, 0);
  expect(liveEarnings({ ...data, clockedIn: { jobId: "a", at: xmas.toISOString() } }, xmas.getTime() + 2 * 3600000)).toBeCloseTo(60, 5);
  expect(liveEarnings(data, at.getTime())).toBe(0);
});
