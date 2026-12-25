import type { Job } from "./types";

const DAY = 86400000;

export function toKey(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function toTime(d: Date) {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function fromKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(key: string, days: number) {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
}

// round() hides the 23 or 25 hour days when the clocks change
export function daysBetween(a: string, b: string) {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / DAY);
}

export function weekStart(key: string) {
  const day = fromKey(key).getDay();
  return addDays(key, day === 0 ? -6 : 1 - day);
}

export function formatDay(key: string) {
  return fromKey(key).toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
}

export function formatRange(start: string, end: string) {
  const f = (k: string) => fromKey(k).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  return `${f(start)} – ${f(end)}`;
}

export function formatTime(t: string) {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

export function payPeriod(job: Pick<Job, "payFrequency" | "payStart">, date: string) {
  if (job.payFrequency === "weekly" || job.payFrequency === "biweekly") {
    const len = job.payFrequency === "weekly" ? 7 : 14;
    const n = Math.floor(daysBetween(job.payStart, date) / len);
    const start = addDays(job.payStart, n * len);
    return { start, end: addDays(start, len - 1) };
  }
  const d = fromKey(date);
  const month = date.slice(0, 8);
  const last = toKey(new Date(d.getFullYear(), d.getMonth() + 1, 0));
  if (job.payFrequency === "monthly") return { start: month + "01", end: last };
  return d.getDate() <= 15
    ? { start: month + "01", end: month + "15" }
    : { start: month + "16", end: last };
}

export type RangeKind = "week" | "month" | "year";

// offset 0 is the current week, month or year, -1 the one before
export function dateRange(kind: RangeKind, today: string, offset: number) {
  if (kind === "week") {
    const start = addDays(weekStart(today), offset * 7);
    const end = addDays(start, 6);
    return { start, end, label: formatRange(start, end) };
  }
  const now = fromKey(today);
  if (kind === "year") {
    const year = String(now.getFullYear() + offset);
    return { start: `${year}-01-01`, end: `${year}-12-31`, label: year };
  }
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const thisYear = first.getFullYear() === now.getFullYear();
  return {
    start: toKey(first),
    end: toKey(new Date(first.getFullYear(), first.getMonth() + 1, 0)),
    label: first.toLocaleDateString("en-CA", thisYear ? { month: "long" } : { month: "long", year: "numeric" }),
  };
}
