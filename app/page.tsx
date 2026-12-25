"use client";

import Link from "next/link";
import { useState } from "react";
import ClockCard from "@/components/ClockCard";
import JobFilter from "@/components/JobFilter";
import Page from "@/components/Page";
import { hoursText, isDone, money, shiftHours, shiftTimes, summarize } from "@/lib/calc";
import { addDays, formatDay, formatRange, formatTime, fromKey, toKey, weekStart } from "@/lib/dates";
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
  const [offset, setOffset] = useState(0);

  const jobName = (id: string) => data.jobs.find((j) => j.id === id)?.name ?? "";
  const start = addDays(weekStart(toKey(new Date(now))), offset * 7);
  const end = addDays(start, 6);
  const inWeek = (s: Shift) => s.date >= start && s.date <= end;

  const mine = data.shifts.filter((s) => filter === "all" || s.jobId === filter);
  const done = mine.filter((s) => isDone(s, now));
  const extra = extraPay(data);
  const week = summarize(done.filter(inWeek), extra);

  const missingTips = done.filter((s) => s.tips === null && data.jobs.find((j) => j.id === s.jobId)?.getsTips);
  const next = mine.filter((s) => !isDone(s, now)).sort((a, b) => shiftTimes(a).from - shiftTimes(b).from)[0];

  // the limit covers every job, whatever the filter says
  const limit = data.settings.weeklyLimit;
  const booked = data.shifts.filter(inWeek).reduce((n, s) => n + shiftHours(s), 0);

  // last 8 weeks is enough to see a pattern without old wages getting in.
  // Shifts still waiting for tips would look worse than they were, so leave them out.
  const recent = done.filter((s) => !missingTips.includes(s) && s.date >= addDays(toKey(new Date(now)), -56));
  const byDay = DAYS.map((name, i) => ({ name, ...summarize(recent.filter((s) => fromKey(s.date).getDay() === i), extra) }))
    .filter((d) => d.count > 0).sort((a, b) => b.hourly - a.hourly);
  const byJob = data.jobs.map((j) => ({ name: j.name, ...summarize(recent.filter((s) => s.jobId === j.id), extra) }))
    .filter((j) => j.count > 0).sort((a, b) => b.hourly - a.hourly);

  return (
    <>
      <JobFilter jobs={data.jobs.filter((j) => !j.archived)} value={filter} onChange={setFilter} />

      <section className="card">
        <div className="flex items-center justify-between">
          <button type="button" className="link" onClick={() => setOffset(offset - 1)}>Previous</button>
          <p className="font-semibold">{offset === 0 ? "This week" : formatRange(start, end)}</p>
          <button type="button" className="link" onClick={() => setOffset(offset + 1)}>Next</button>
        </div>
        {week.count === 0 ? (
          <p className="py-6 text-center">No finished shifts {offset === 0 ? "yet this week" : "this week"}.</p>
        ) : (
          <>
            <h1 className="mt-2 text-sm">You really made, per hour</h1>
            <p className="text-6xl font-bold tracking-tight">{money(week.hourly)}</p>
            <p className="mt-1 text-sm">{money(week.wageHourly)} wage + {money(week.hourly - week.wageHourly)} tips</p>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
              <div><dt>Earned</dt><dd className="text-lg font-bold">{money(week.total)}</dd></div>
              <div><dt>Tips</dt><dd className="text-lg font-bold">{money(week.tips)}</dd></div>
              <div><dt>Hours</dt><dd className="text-lg font-bold">{hoursText(week.hours)}</dd></div>
            </dl>
            {missingTips.some(inWeek) && <p className="mt-2 text-sm font-semibold">Some tips aren&apos;t added yet, so this is lower than what you made.</p>}
            <p className="mt-2 text-sm text-neutral-600">Before tax. See Pay for your cheque.</p>
          </>
        )}
      </section>

      {limit !== null && (
        <section className="card mt-4">
          <div className="flex justify-between text-sm">
            <h2 className="font-semibold">Weekly hours, all jobs</h2>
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
