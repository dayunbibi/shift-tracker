import { round2, shiftHours, shiftTimes } from "./calc";
import { addDays, fromKey, toKey } from "./dates";
import type { AppData, HolidayChoice, Job, Shift } from "./types";

// Rules from Ontario's guide to the Employment Standards Act:
// ontario.ca/document/your-guide-employment-standards-act-0
const OVERTIME_AFTER = 44;
const VACATION = 0.04;

// Toronto uses the Ontario rate. The new one is announced by April 1 and starts every October 1:
// ontario.ca/minimumwage
export const MINIMUM_WAGE = { general: 17.95, student: 16.9, since: "Oct 2026" };

// nth Monday of a month (month is 0-11)
function monday(year: number, month: number, nth: number) {
  const first = new Date(year, month, 1).getDay();
  return toKey(new Date(year, month, 1 + ((8 - first) % 7) + (nth - 1) * 7));
}

function goodFriday(year: number) {
  // the usual Easter Sunday formula, minus two days
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return toKey(new Date(year, Math.floor(n / 31) - 1, (n % 31) + 1 - 2));
}

export function holidays(year: number): Record<string, string> {
  const may24 = new Date(year, 4, 24);
  may24.setDate(24 - ((may24.getDay() + 6) % 7));
  return {
    [`${year}-01-01`]: "New Year's Day",
    [monday(year, 1, 3)]: "Family Day",
    [goodFriday(year)]: "Good Friday",
    [toKey(may24)]: "Victoria Day",
    [`${year}-07-01`]: "Canada Day",
    [monday(year, 8, 1)]: "Labour Day",
    [monday(year, 9, 2)]: "Thanksgiving",
    [`${year}-12-25`]: "Christmas Day",
    [`${year}-12-26`]: "Boxing Day",
  };
}

export const holidayName = (date: string): string | undefined => holidays(Number(date.slice(0, 4)))[date];

export function holidaysBetween(start: string, end: string) {
  const out: { date: string; name: string }[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) {
    const name = holidayName(d);
    if (name) out.push({ date: d, name });
  }
  return out;
}

const choiceFor = (job: Job, date: string): HolidayChoice => job.holidays?.[date] ?? "paid";

// The employer picks the work week. A weekly pay period almost always lines up with it.
// Without one, Ontario uses Sunday to Saturday.
function workWeek(job: Job, date: string) {
  const byWeek = job.payFrequency === "weekly" || job.payFrequency === "biweekly";
  const first = byWeek ? fromKey(job.payStart).getDay() : 0;
  return addDays(date, -((fromKey(date).getDay() - first + 7) % 7));
}

// Paid hours of a shift that fall on a holiday paying 1.5x. A shift past midnight can
// be half on a holiday, or on two of them (Christmas into Boxing Day).
function premiumHours(job: Job, s: Shift) {
  const { from, to } = shiftTimes(s);
  const midnight = fromKey(addDays(s.date, 1)).getTime();
  const pays = (date: string) => holidayName(date) !== undefined && choiceFor(job, date) !== "later";
  const before = pays(s.date) ? Math.min(to, midnight) - from : 0;
  const after = pays(addDays(s.date, 1)) ? Math.max(0, to - midnight) : 0;
  return to > from ? shiftHours(s) * ((before + after) / (to - from)) : 0;
}

export type Split = { regular: number; overtime: number; holiday: number };

// Splits every shift at one job into regular, overtime and holiday hours.
export function splitHours(job: Job, shifts: Shift[]) {
  const out = new Map<string, Split>();
  const week = new Map<string, number>();
  const mine = shifts.filter((s) => s.jobId === job.id).sort((a, b) => shiftTimes(a).from - shiftTimes(b).from);
  for (const s of mine) {
    const key = workWeek(job, s.date);
    const soFar = week.get(key) ?? 0;
    const holiday = premiumHours(job, s);
    // holiday hours already pay 1.5x, so they don't count toward 44
    const counted = shiftHours(s) - holiday;
    const overtime = Math.min(counted, Math.max(0, soFar + counted - OVERTIME_AFTER));
    week.set(key, soFar + counted);
    out.set(s.id, { regular: counted - overtime, overtime, holiday });
  }
  return out;
}

// What each shift pays on top of the normal wage, by shift id.
export function extraPay(data: AppData, shifts = data.shifts) {
  const out: Record<string, number> = {};
  if (data.settings.province !== "ON") return out;
  for (const job of data.jobs) {
    const split = splitHours(job, shifts);
    for (const s of shifts) {
      const h = split.get(s.id);
      if (h) out[s.id] = round2((h.overtime + h.holiday) * s.wage * 0.5);
    }
  }
  return out;
}

// Regular wages from the four work weeks before the holiday's week, divided by 20.
// Overtime and 1.5x holiday hours don't count as regular wages.
export function holidayPay(job: Job, shifts: Shift[], date: string) {
  if (choiceFor(job, date) !== "paid") return 0;
  if (job.archived && !shifts.some((s) => s.jobId === job.id && s.date >= date)) return 0;
  const end = workWeek(job, date);
  const start = addDays(end, -28);
  const split = splitHours(job, shifts);
  const wages = shifts
    .filter((s) => s.jobId === job.id && s.date >= start && s.date < end)
    .reduce((n, s) => n + (split.get(s.id)?.regular ?? 0) * s.wage, 0);
  return round2((wages * (job.vacationPay ? 1 + VACATION : 1)) / 20);
}

// Everything on one cheque before deductions.
export function grossPay(job: Job, all: Shift[], period: { start: string; end: string }, today: string, ontario: boolean) {
  const shifts = all.filter((s) => s.jobId === job.id && s.date >= period.start && s.date <= period.end);
  const split = ontario ? splitHours(job, all) : new Map<string, Split>();
  const line = { hours: 0, pay: 0 };
  const regular = { ...line }, overtime = { ...line }, holidayWork = { ...line };
  for (const s of shifts) {
    const h = split.get(s.id) ?? { regular: shiftHours(s), overtime: 0, holiday: 0 };
    regular.hours += h.regular;
    regular.pay += round2(h.regular * s.wage);
    overtime.hours += h.overtime;
    overtime.pay += round2(h.overtime * s.wage * 1.5);
    holidayWork.hours += h.holiday;
    holidayWork.pay += round2(h.holiday * s.wage * 1.5);
  }
  const days = ontario
    ? holidaysBetween(period.start, period.end).filter((h) => h.date <= today).map((h) => ({
        ...h,
        choice: choiceFor(job, h.date),
        pay: holidayPay(job, all, h.date),
        worked: shifts.some((s) => s.date === h.date || (s.date === addDays(h.date, -1) && shiftTimes(s).to > fromKey(h.date).getTime())),
      }))
    : [];
  const wages = round2(regular.pay + overtime.pay + holidayWork.pay + days.reduce((n, d) => n + d.pay, 0));
  const vacation = job.vacationPay ? round2(wages * VACATION) : 0;
  return { regular, overtime, holidayWork, days, vacation, total: round2(wages + vacation) };
}

export function holidayPremium(job: Job, now: number) {
  const date = toKey(new Date(now));
  return holidayName(date) && choiceFor(job, date) !== "later" ? 1.5 : 1;
}
