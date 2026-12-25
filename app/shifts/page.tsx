"use client";

import Link from "next/link";
import { useState } from "react";
import JobFilter from "@/components/JobFilter";
import Page from "@/components/Page";
import { hoursText, isDone, money, shiftHours, shiftTimes, summarize } from "@/lib/calc";
import { addDays, formatDay, formatTime } from "@/lib/dates";
import { extraPay, holidayName } from "@/lib/ontario";
import { newId, updateData, useNow } from "@/lib/store";
import type { AppData, Shift } from "@/lib/types";

export default function ShiftsPage() {
  return <Page>{(data) => <Shifts data={data} />}</Page>;
}

function Shifts({ data }: { data: AppData }) {
  const now = useNow();
  const [filter, setFilter] = useState("all");
  const [message, setMessage] = useState("");

  const extra = extraPay(data);
  const list = data.shifts.filter((s) => filter === "all" || s.jobId === filter)
    .sort((a, b) => shiftTimes(b).from - shiftTimes(a).from);
  const planned = list.filter((s) => !isDone(s, now)).reverse();
  const done = list.filter((s) => isDone(s, now));

  function repeat(s: Shift) {
    const date = addDays(s.date, 7);
    if (data.shifts.some((x) => x.jobId === s.jobId && x.date === date && x.start === s.start)) {
      setMessage(`You already have that shift on ${formatDay(date)}.`);
      return;
    }
    const wage = data.jobs.find((j) => j.id === s.jobId)?.wage ?? s.wage;
    updateData((d) => ({ ...d, shifts: [...d.shifts, { ...s, id: newId(), date, wage, tips: null, tipOut: 0, note: "" }] }));
    setMessage(`Added ${formatDay(date)}.`);
  }

  const row = (s: Shift, isPlanned: boolean) => {
    const sum = summarize([s], extra);
    const job = data.jobs.find((j) => j.id === s.jobId);
    return (
      <li key={s.id} className="card">
        <div className="flex justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold">{formatDay(s.date)}</p>
            <p className="truncate text-sm">{job?.name}</p>
            <p className="text-sm">{formatTime(s.start)} – {formatTime(s.end)}, {hoursText(shiftHours(s))}</p>
            {extra[s.id] > 0 && <p className="text-sm">{money(extra[s.id])} extra for {holidayName(s.date) ?? "overtime or a holiday"}</p>}
            {s.note && <p className="break-words text-sm text-neutral-600">{s.note}</p>}
          </div>
          <div className="shrink-0 text-right">
            {isPlanned ? (
              <><p className="font-bold">{money(sum.wages)}</p><p className="text-sm">{job?.getsTips ? "before tips" : "expected"}</p></>
            ) : (
              <>
                <p className="font-bold">{money(sum.hourly)}/h</p>
                <p className="text-sm">{money(sum.total)} total</p>
                {job?.getsTips && <p className="text-sm">{s.tips === null ? "Tips not added" : `${money(sum.tips)} tips`}</p>}
              </>
            )}
          </div>
        </div>
        <div className="mt-1 flex gap-5">
          <Link href={`/shifts/edit?id=${s.id}`} className="link">Edit</Link>
          {!job?.archived && <button type="button" className="link" onClick={() => repeat(s)}>Repeat next week</button>}
        </div>
      </li>
    );
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Shifts</h1>
        <Link href="/shifts/edit" className="btn">Add a shift</Link>
      </div>
      <JobFilter jobs={data.jobs} value={filter} onChange={setFilter} />
      <p role="status" className="text-sm font-semibold">{message}</p>
      {list.length === 0 && <p className="card mt-2">No shifts yet. Add the last one you worked.</p>}
      {planned.length > 0 && <><h2 className="mb-2 mt-4 font-semibold">Coming up</h2><ul className="space-y-3">{planned.map((s) => row(s, true))}</ul></>}
      {done.length > 0 && <><h2 className="mb-2 mt-6 font-semibold">Worked</h2><ul className="space-y-3">{done.map((s) => row(s, false))}</ul></>}
    </>
  );
}
