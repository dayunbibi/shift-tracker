"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toKey, toTime } from "@/lib/dates";
import { updateData, useData, useNow } from "@/lib/store";

export default function ClockCard() {
  const data = useData();
  const now = useNow();
  const router = useRouter();
  const jobs = data.jobs.filter((j) => !j.archived);
  const [picked, setPicked] = useState("");
  const jobId = picked || data.shifts.at(-1)?.jobId || jobs[0]?.id;
  const current = jobs.some((j) => j.id === jobId) ? jobId : jobs[0]?.id;

  if (data.clockedIn) {
    const started = new Date(data.clockedIn.at);
    const mins = Math.max(0, Math.floor((now - started.getTime()) / 60000));
    const job = data.jobs.find((j) => j.id === data.clockedIn?.jobId);

    // opens the form with the times filled in, nothing is lost if you go back
    const clockOut = () => {
      const q = new URLSearchParams({
        clock: "1", job: data.clockedIn!.jobId, date: toKey(started), start: toTime(started), end: toTime(new Date()),
      });
      router.push(`/shifts/edit?${q}`);
    };

    return (
      <section className="card mt-4 flex items-center justify-between gap-3">
        <div>
          <p className="font-semibold">At {job?.name}</p>
          <p className="text-sm">{Math.floor(mins / 60)} h {mins % 60} min so far</p>
          <button type="button" className="link" onClick={() => updateData((d) => ({ ...d, clockedIn: null }))}>Cancel</button>
        </div>
        <button type="button" className="btn" onClick={clockOut}>Clock out</button>
      </section>
    );
  }

  return (
    <section className="card mt-4 flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <label className="label" htmlFor="clock-job">Starting work?</label>
        <select id="clock-job" className="field" value={current} onChange={(e) => setPicked(e.target.value)}>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
        </select>
      </div>
      <button type="button" className="btn"
        onClick={() => current && updateData((d) => ({ ...d, clockedIn: { jobId: current, at: new Date().toISOString() } }))}>
        Clock in
      </button>
    </section>
  );
}
