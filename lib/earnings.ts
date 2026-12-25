import { round2, summarize } from "./calc";
import { addDays, payPeriod } from "./dates";
import { grossPay, holidayPremium } from "./ontario";
import { deductions } from "./payroll";
import type { AppData, Job, Shift } from "./types";

type Range = { start: string; end: string };

// Everything earned in a week, month or year. Tax is worked out per cheque, so each
// pay period keeps its own tax rate even when only part of it falls in the range.
export function earnings(data: AppData, jobs: Job[], done: Shift[], range: Range, today: string) {
  const ontario = data.settings.province === "ON";
  const end = range.end < today ? range.end : today;
  let pay = 0, tips = 0, afterTax = 0, hours = 0;

  for (const job of jobs) {
    const mine = done.filter((s) => s.jobId === job.id);
    if (mine.length === 0) continue;
    const first = mine.reduce((d, s) => (s.date < d ? s.date : d), mine[0].date);

    const cheque = (r: Range) => {
      const sum = summarize(mine.filter((s) => s.date >= r.start && s.date <= r.end));
      const wages = grossPay(job, mine, r, today, ontario).total;
      const onCheque = job.tipsPaid === "cheque" ? sum.tips : 0;
      return { wages, tips: sum.tips, hours: sum.hours, gross: wages + onCheque, direct: sum.tips - onCheque };
    };

    let from = range.start > first ? range.start : first;
    while (from <= end) {
      const period = payPeriod(job, from);
      const part = cheque({ start: from, end: period.end < end ? period.end : end });
      const whole = cheque(period).gross;
      const net = deductions(whole, job.payFrequency, data.settings.province, Number(period.end.slice(0, 4))).net;
      pay += part.wages;
      tips += part.tips;
      hours += part.hours;
      afterTax += part.direct + (whole > 0 ? part.gross * (net / whole) : 0);
      from = addDays(period.end, 1);
    }
  }
  return { pay: round2(pay), tips: round2(tips), total: round2(pay + tips), afterTax: round2(afterTax), hours };
}

// What a running shift has made so far. Breaks and overtime are sorted out at clock out.
export function liveEarnings(data: AppData, now: number) {
  const job = data.jobs.find((j) => j.id === data.clockedIn?.jobId);
  if (!job || !data.clockedIn) return 0;
  const from = new Date(data.clockedIn.at).getTime();
  const hours = Math.max(0, now - from) / 3600000;
  return hours * job.wage * (data.settings.province === "ON" ? holidayPremium(job, now) : 1);
}
