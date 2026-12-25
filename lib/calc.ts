import { addDays, fromKey } from "./dates";
import type { Shift } from "./types";

const minutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export const money = (n: number) =>
  n.toLocaleString("en-CA", { style: "currency", currency: "CAD" });

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export const hoursText = (n: number) => `${round2(n)} h`;

export function shiftHours(s: Pick<Shift, "start" | "end" | "breakMin">) {
  let mins = minutes(s.end) - minutes(s.start);
  if (mins <= 0) mins += 24 * 60;
  return Math.max(0, mins - s.breakMin) / 60;
}

export function shiftWages(s: Shift) {
  return round2(shiftHours(s) * s.wage);
}

export function shiftTips(s: Shift) {
  return (s.tips ?? 0) - s.tipOut;
}

export function shiftTimes(s: Pick<Shift, "date" | "start" | "end">) {
  const from = fromKey(s.date);
  from.setMinutes(minutes(s.start));
  const overnight = minutes(s.end) <= minutes(s.start);
  const to = fromKey(overnight ? addDays(s.date, 1) : s.date);
  to.setMinutes(minutes(s.end));
  return { from: from.getTime(), to: to.getTime() };
}

export const isDone = (s: Shift, now: number) => shiftTimes(s).to <= now;

export function overlaps(a: Pick<Shift, "date" | "start" | "end">, b: Pick<Shift, "date" | "start" | "end">) {
  const x = shiftTimes(a);
  const y = shiftTimes(b);
  return x.from < y.to && y.from < x.to;
}

// extra is overtime and holiday premium by shift id, from extraPay()
export function summarize(shifts: Shift[], extra: Record<string, number> = {}) {
  const hours = shifts.reduce((n, s) => n + shiftHours(s), 0);
  const wages = round2(shifts.reduce((n, s) => n + shiftWages(s) + (extra[s.id] ?? 0), 0));
  const tips = round2(shifts.reduce((n, s) => n + shiftTips(s), 0));
  const total = round2(wages + tips);
  return {
    count: shifts.length,
    hours,
    wages,
    tips,
    total,
    hourly: hours > 0 ? total / hours : 0,
    wageHourly: hours > 0 ? wages / hours : 0,
  };
}
