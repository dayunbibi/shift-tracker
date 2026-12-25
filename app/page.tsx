"use client";

import Link from "next/link";
import { useState } from "react";
import ClockCard from "@/components/ClockCard";
import Earned from "@/components/Earned";
import JobFilter from "@/components/JobFilter";
import Page from "@/components/Page";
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

  return (
    <>
      <JobFilter jobs={data.jobs.filter((j) => !j.archived)} value={filter} onChange={setFilter} />

      <section className="card">
        <div role="group" aria-label="Show earnings by" className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1">
          {(["week", "month", "year"] as const).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => { setKind(k); setOffset(0); }}
              className={`h-11 rounded-md text-sm font-semibold capitalize ${kind === k ? "bg-neutral-900 text-white" : ""}`}>
              {k}
            </button>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <button type="button" className="link" onClick={() => setOffset(offset - 1)}>Previous</button>
          <p className="font-semibold">{range.label}</p>
          <button type="button" className="link disabled:opacity-40" disabled={offset === 0} onClick={() => setOffset(offset + 1)}>Next</button>
        </div>
        <h1 className="mt-2 text-sm">{title}</h1>
        <Earned data={data} total={earned.total} live={live} />
        {earned.total === 0 && !live ? (
          <p className="mt-1 text-sm">No finished shifts here yet.</p>
        ) : (
          <>
            {earned.total > 0 && <p className="mt-1 font-semibold">About {money(Math.round(earned.afterTax)).replace(".00", "")} after tax{live && ", not counting this shift"}</p>}
            <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
              <div><dt>Pay</dt><dd className="text-base font-bold">{money(earned.pay)}</dd></div>
              <div><dt>Tips</dt><dd className="text-base font-bold">{money(earned.tips)}</dd></div>
              <div><dt>Hours</dt><dd className="text-base font-bold">{hoursText(earned.hours)}</dd></div>
            </dl>
            {worked.hours > 0 && <p className="mt-3 text-sm">{money(worked.hourly)} an hour{worked.tips > 0 && " with tips"}</p>}
            {missingTips.some(inRange) && <p className="mt-2 text-sm font-semibold">Some tips aren&apos;t added yet, so you made more than this.</p>}
          </>
        )}
      </section>

      {limit !== null && (
        <section className="card mt-4">
          <div className="flex justify-between text-sm">
            <h2 className="font-semibold">This week&apos;s hours, all jobs</h2>
            <span>{hoursText(booked)} of {hoursText(limit)}</span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-neutral-200" aria-hidden="true">
            <div className={`h-full ${booked > limit ? "bg-red-700" : "bg-neutral-900"}`} style={{ width: `${Math.min(100, (booked / limit) * 100)}%` }} />
          </div>
          <p className={`mt-2 text-sm ${booked > limit ? "font-semibold text-red-800" : ""}`}>
            {booked > limit ? `${hoursText(booked - limit)} over your limit, planned shifts included.` : `${hoursText(limit - booked)} left, planned shifts included.`}
          </p>
        </section>
      )}

      <ClockCard />
      <Link href="/shifts/edit" className="btn mt-4 w-full">Add a shift</Link>

      {missingTips.length > 0 && (
        <section className="card mt-4">
          <h2 className="font-semibold">Tips to fill in</h2>
          {missingTips.slice(0, 5).map((s) => (
            <Link key={s.id} href={`/shifts/edit?id=${s.id}`} className="flex min-h-11 items-center justify-between">
              <span>{formatDay(s.date)}, {jobName(s.jobId)}</span><span className="font-semibold underline">Add tips</span>
            </Link>
          ))}
        </section>
      )}

      {next && (
        <section className="card mt-4">
          <h2 className="font-semibold">Next shift</h2>
          <p>{jobName(next.jobId)}, {formatDay(next.date)}, {formatTime(next.start)} – {formatTime(next.end)}</p>
        </section>
      )}

      {filter === "all" && byJob.length > 1 && <Ranking title="Which job pays you more" rows={byJob} />}
      {byDay.length > 1 && <Ranking title="Which days pay you more" rows={byDay} />}
    </>
  );
}

function Ranking({ title, rows }: { title: string; rows: { name: string; hourly: number; count: number }[] }) {
  const top = rows[0].hourly;
  return (
    <section className="card mt-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="text-sm text-neutral-600">Per hour with tips, last 8 weeks</p>
      <ul className="mt-3 space-y-3">
        {rows.map((r) => (
          <li key={r.name}>
            <div className="flex justify-between text-sm">
              <span>{r.name} <span className="text-neutral-600">({r.count} {r.count === 1 ? "shift" : "shifts"})</span></span>
              <span className="font-bold">{money(r.hourly)}</span>
            </div>
            <div className="mt-1 h-2 rounded-full bg-neutral-900" style={{ width: `${(r.hourly / top) * 100}%` }} aria-hidden="true" />
          </li>
        ))}
      </ul>
    </section>
  );
}
