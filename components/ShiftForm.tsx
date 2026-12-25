"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { hoursText, isDone, money, overlaps, shiftHours, summarize } from "@/lib/calc";
import { formatDay, toKey } from "@/lib/dates";
import { extraPay } from "@/lib/ontario";
import { newId, updateData, useNow } from "@/lib/store";
import type { AppData, Shift } from "@/lib/types";

type Props = {
  data: AppData;
  shift?: Shift;
  preset?: { jobId?: string; date?: string; start?: string; end?: string; fromClock?: boolean };
};

export default function ShiftForm({ data, shift, preset }: Props) {
  const router = useRouter();
  const now = useNow();
  const jobs = data.jobs.filter((j) => !j.archived || j.id === shift?.jobId);
  const last = data.shifts.at(-1);

  const [jobId, setJobId] = useState(() => {
    const want = shift?.jobId ?? preset?.jobId ?? last?.jobId;
    return jobs.find((j) => j.id === want)?.id ?? jobs[0].id;
  });
  const [date, setDate] = useState(shift?.date ?? preset?.date ?? toKey(new Date()));
  const [start, setStart] = useState(shift?.start ?? preset?.start ?? last?.start ?? "17:00");
  const [end, setEnd] = useState(shift?.end ?? preset?.end ?? last?.end ?? "22:00");
  const [breakMin, setBreakMin] = useState(String(shift?.breakMin ?? last?.breakMin ?? 0));
  const [tips, setTips] = useState(shift?.tips != null ? String(shift.tips) : "");
  const [tipOut, setTipOut] = useState(shift?.tipOut ? String(shift.tipOut) : "");
  const [note, setNote] = useState(shift?.note ?? "");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const job = jobs.find((j) => j.id === jobId)!;
  const ready = Boolean(date && start && end);
  const draft: Shift = {
    id: shift?.id ?? "draft",
    jobId,
    date,
    start,
    end,
    breakMin: Math.max(0, Number(breakMin) || 0),
    // keep the old wage when editing, unless the shift moved to another job
    wage: shift && shift.jobId === jobId ? shift.wage : job.wage,
    tips: job.getsTips && tips !== "" ? Number(tips) : null,
    tipOut: job.getsTips ? Number(tipOut) || 0 : 0,
    note: note.trim(),
  };
  const hours = ready ? shiftHours(draft) : 0;
  const extra = ready ? extraPay(data, [...data.shifts.filter((s) => s.id !== shift?.id), draft]) : {};
  const totals = ready ? summarize([draft], extra) : null;
  const clash = ready ? data.shifts.find((s) => s.id !== shift?.id && overlaps(s, draft)) : undefined;
  const planned = ready && !isDone(draft, now);

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (hours <= 0) {
      setError("The break is as long as the shift. Check the times.");
      return;
    }
    const saved = { ...draft, id: shift?.id ?? newId() };
    try {
      updateData((d) => ({
        ...d,
        shifts: shift ? d.shifts.map((s) => (s.id === shift.id ? saved : s)) : [...d.shifts, saved],
        clockedIn: preset?.fromClock ? null : d.clockedIn,
      }));
      router.push("/shifts");
    } catch {
      setError("Couldn't save. Your browser storage may be full or turned off.");
    }
  }

  function remove() {
    if (!confirmDelete) return setConfirmDelete(true);
    updateData((d) => ({ ...d, shifts: d.shifts.filter((s) => s.id !== shift?.id) }));
    router.push("/shifts");
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h1 className="text-2xl font-bold">{shift ? "Edit shift" : "Add a shift"}</h1>
      <div>
        <label className="label" htmlFor="job">Where</label>
        <select id="job" className="field" value={jobId} onChange={(e) => setJobId(e.target.value)}>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="date">Date</label>
          <input id="date" type="date" required className="field" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="break">Unpaid break (min)</label>
          <input id="break" type="number" inputMode="numeric" min="0" step="1" className="field" value={breakMin} onChange={(e) => setBreakMin(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="start">Start</label>
          <input id="start" type="time" required className="field" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="end">End</label>
          <input id="end" type="time" required className="field" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        {job.getsTips && (
          <>
            <div>
              <label className="label" htmlFor="tips">Tips ($)</label>
              <input id="tips" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Add later" className="field" value={tips} onChange={(e) => setTips(e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="tipout">Tip-out ($)</label>
              <input id="tipout" type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" className="field" value={tipOut} onChange={(e) => setTipOut(e.target.value)} />
            </div>
          </>
        )}
      </div>
      {job.getsTips && <p className="text-sm text-neutral-600">Tip-out is the part you pass on to the kitchen, bar or host.</p>}
      <div>
        <label className="label" htmlFor="note">Note (optional)</label>
        <input id="note" className="field" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>

      {totals && (
        <section className="card" aria-live="polite">
          <p className="text-sm">{planned ? (job.getsTips ? "Expected, before tips" : "Expected") : "This shift, per hour"}</p>
          <p className="text-4xl font-bold">{money(planned ? totals.wages : totals.hourly)}</p>
          <p className="mt-1 text-sm">{hoursText(hours)} at {money(draft.wage)}, total {money(totals.total)}</p>
          {extra[draft.id] > 0 && <p className="text-sm">Includes {money(extra[draft.id])} extra for overtime or a public holiday.</p>}
        </section>
      )}
      {hours > 14 && <p className="text-sm font-semibold text-red-800">That&apos;s {hoursText(hours)}. Check AM and PM.</p>}
      {clash && <p className="text-sm font-semibold text-red-800">This overlaps your shift on {formatDay(clash.date)}.</p>}
      {error && <p role="alert" className="text-sm font-semibold text-red-800">{error}</p>}

      <div className="flex gap-3">
        <button type="submit" className="btn flex-1">Save shift</button>
        <button type="button" className="btn-plain" onClick={() => router.back()}>Cancel</button>
      </div>
      {shift && <button type="button" className="link text-red-800" onClick={remove}>{confirmDelete ? "Tap again to delete" : "Delete shift"}</button>}
    </form>
  );
}
