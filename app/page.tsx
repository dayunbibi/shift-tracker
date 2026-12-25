"use client";

import Link from "next/link";
import { useState } from "react";
import Earned from "@/components/Earned";
import HomeActions from "@/components/HomeActions";
import JobFilter from "@/components/JobFilter";
import Page from "@/components/Page";
import Poured from "@/components/Poured";
import { hoursText, isDone, money, shiftHours, shiftTimes, summarize } from "@/lib/calc";
import { addDays, dateRange, formatDay, formatTime, fromKey, toKey, weekStart, type RangeKind } from "@/lib/dates";
import { earnings } from "@/lib/earnings";
import { extraPay } from "@/lib/ontario";
import { useNow } from "@/lib/store";
import type { AppData, Shift } from "@/lib/types";

const DAYS = ["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"];

export default function HomePage() {
  return <Page>{(data) => <Home data={data} />}</Page>;
}

function Home({ data }: { data: AppData }) {
  const now = useNow();
  const [filter, setFilter] = useState("all");
  const [kind, setKind] = useState<RangeKind>("month");
  const [offset, setOffset] = useState(0);

  const jobName = (id: string) => data.jobs.find((j) => j.id === id)?.name ?? "";
  const today = toKey(new Date(now));
  const range = dateRange(kind, today, offset);
  const inRange = (s: Shift) => s.date >= range.start && s.date <= range.end;
  const monday = weekStart(today);
  const inWeek = (s: Shift) => s.date >= monday && s.date <= addDays(monday, 6);

  const mine = data.shifts.filter((s) => filter === "all" || s.jobId === filter);
  const done = mine.filter((s) => isDone(s, now));
  const extra = extraPay(data);
  const worked = summarize(done.filter(inRange), extra);
  const earned = earnings(data, data.jobs.filter((j) => filter === "all" || j.id === filter), done, range, today);
  const live = offset === 0 && data.clockedIn !== null && (filter === "all" || data.clockedIn.jobId === filter);
  const afterTax = money(Math.round(earned.afterTax)).replace(".00", "");
  const title = offset !== 0
    ? `You earned${kind === "week" ? "" : ` in ${range.label}`}`
    : `Earned so far ${kind === "week" ? "this week" : `in ${range.label}`}`;

  const missingTips = done.filter((s) => s.tips === null && data.jobs.find((j) => j.id === s.jobId)?.getsTips);
  const next = mine.filter((s) => !isDone(s, now)).sort((a, b) => shiftTimes(a).from - shiftTimes(b).from)[0];

  // the limit covers every job, whatever the filter says
  const limit = data.settings.weeklyLimit;
  const booked = data.shifts.filter(inWeek).reduce((n, s) => n + shiftHours(s), 0);

  // last 8 weeks is enough to see a pattern without old wages getting in.
  // Shifts still waiting for tips would look worse than they were, so leave them out.
  const recent = done.filter((s) => !missingTips.includes(s) && s.date >= addDays(today, -56));
  const byDay = DAYS.map((name, i) => ({ name, ...summarize(recent.filter((s) => fromKey(s.date).getDay() === i), extra) }))
    .filter((d) => d.count > 0).sort((a, b) => b.hourly - a.hourly);
  const byJob = data.jobs.map((j) => ({ name: j.name, ...summarize(recent.filter((s) => s.jobId === j.id), extra) }))
    .filter((j) => j.count > 0).sort((a, b) => b.hourly - a.hourly);

  const hasTips = data.jobs.some((j) => j.getsTips && (filter === "all" || j.id === filter)) || earned.tips !== 0;
  const stat = "font-number text-[clamp(1.75rem,10vw,2.5rem)] font-normal leading-tight whitespace-nowrap tabular-nums";

  return (
    <div className={data.clockedIn ? "pb-44" : "pb-20"}>
      <JobFilter jobs={data.jobs.filter((j) => !j.archived)} value={filter} onChange={setFilter} />

      <div role="group" aria-label="Show earnings by" className="grid grid-cols-3 border border-line">
        {(["week", "month", "year"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setOffset(0); }}
            className={`h-11 text-base font-semibold capitalize ${kind === k ? "bg-line" : "text-mist"}`}>
            {k}
          </button>
        ))}
      </div>
      <div className="mt-1 flex items-center justify-between font-semibold">
        <button type="button" className="h-11 pr-4" onClick={() => setOffset(offset - 1)}>Previous</button>
        <p>{range.label}</p>
        <button type="button" className="h-11 pl-4 disabled:text-edge" disabled={offset === 0} onClick={() => setOffset(offset + 1)}>Next</button>
      </div>

      <h1 className="mt-3 text-xl font-semibold">{title}</h1>
      <Earned data={data} total={earned.total} tips={earned.tips} live={live} />

      {earned.total === 0 && !live ? (
        <p className="mt-2">No finished shifts here yet.</p>
      ) : (
        <>
          {earned.total > 0 && <p className="mt-2 font-semibold">{live ? `About ${afterTax} after tax, not counting this shift` : `After tax, about ${afterTax}`}</p>}
          <dl className="mt-3 flex justify-between gap-3">
            <div><dt className="text-sm text-mist">Wages</dt><dd className={stat}>{money(earned.pay)}</dd></div>
            {hasTips && <div><dt className="text-sm text-mist">Tips</dt><dd className={`${stat} text-tip`}>{money(earned.tips)}</dd></div>}
            <div><dt className="text-sm text-mist">Hours</dt><dd className={stat}>{hoursText(earned.hours)}</dd></div>
          </dl>
          {worked.hours > 0 && <p className="text-sm text-mist">{money(worked.hourly)} an hour{worked.tips > 0 && " with tips"}</p>}
        </>
      )}

      {missingTips.slice(0, 3).map((s) => (
        <Link key={s.id} href={`/shifts/edit?id=${s.id}`} className="mt-3 flex min-h-14 items-center gap-3 border-2 border-dashed border-tip px-4 font-semibold">
          <span className="shrink-0 text-tip">Tips to fill in</span>
          <span className="min-w-0 flex-1 truncate">{formatDay(s.date)}, {jobName(s.jobId)}</span>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m9 5 7 7-7 7" /></svg>
        </Link>
      ))}

      {limit !== null && (
        <section className="mt-7">
          <div className="flex justify-between gap-3 font-semibold">
            <h2>This week&apos;s hours, all jobs</h2>
            <span>{hoursText(booked)} of {hoursText(limit)}</span>
          </div>
          <div className="mt-2 h-3 bg-line" aria-hidden="true">
            <div className={`h-full ${booked > limit ? "bg-warn" : "bg-cream"}`} style={{ width: `${Math.min(100, (booked / limit) * 100)}%` }} />
          </div>
          <p className={`mt-1 text-sm ${booked > limit ? "font-semibold text-warn" : "text-mist"}`}>
            {booked > limit ? `${hoursText(booked - limit)} over your limit, planned shifts included` : `${hoursText(limit - booked)} left, planned shifts included`}
          </p>
        </section>
      )}

      {next && (
        <section className="mt-7">
          <h2 className="font-semibold">Next shift</h2>
          <p className="text-mist">{jobName(next.jobId)}, {formatDay(next.date)}, {formatTime(next.start)} – {formatTime(next.end)}</p>
        </section>
      )}

      {byDay.length > 1 && <Ranking title="Which days pay you more" rows={byDay} />}
      {filter === "all" && byJob.length > 1 && <Ranking title="Which job pays you more" rows={byJob} />}

      <HomeActions data={data} jobId={filter === "all" ? undefined : filter} />
    </div>
  );
}

function Ranking({ title, rows }: { title: string; rows: { name: string; hourly: number; hours: number; tips: number }[] }) {
  return (
    <section className="mt-7">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-sm text-mist">Per hour with tips, last 8 weeks</p>
      <ul className="mt-2 grid grid-cols-3 gap-x-3 gap-y-2">
        {rows.map((r) => (
          <li key={r.name} className="min-w-0">
            <p className="truncate text-sm text-mist">{r.name}</p>
            <Poured total={r.hourly} tips={r.tips / r.hours} className="text-[2.5rem]" />
          </li>
        ))}
      </ul>
    </section>
  );
}
