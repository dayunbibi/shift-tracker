"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { hoursText, isDone, money, overlaps, shiftHours, summarize } from "@/lib/calc";
import { formatDay, toKey } from "@/lib/dates";
import { extraPay } from "@/lib/ontario";
import { newId, updateData, useNow } from "@/lib/store";
import type { AppData, Shift } from "@/lib/types";
import Poured from "./Poured";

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
    <form onSubmit={save} className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="title">{shift ? "Edit shift" : "Add a shift"}</h1>
        <button type="button" aria-label="Close" className="-mr-2.5 grid size-11 place-items-center" onClick={() => router.back()}>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4l16 16M20 4L4 20" /></svg>
        </button>
      </div>

      <section>
        <p className="text-xl font-semibold">{planned ? "You'll earn" : "You earned"}</p>
        <Poured hero total={totals?.total ?? 0} tips={totals?.tips ?? 0} />
        <p className="mt-2">
          {money(totals?.hourly ?? 0)} an hour, {hoursText(hours)}{planned && job.getsTips && draft.tips === null && ", before tips"}
        </p>
        {extra[draft.id] > 0 && <p className="text-sm text-mist">Includes {money(extra[draft.id])} extra for overtime or a public holiday</p>}
      </section>

      {hours > 14 && <p className="font-semibold text-warn">That&apos;s {hoursText(hours)}. Check AM and PM.</p>}
      {clash && <p className="font-semibold text-warn">This overlaps your shift on {formatDay(clash.date)}.</p>}

      {job.getsTips && (
        <>
          <label className={`block border-2 bg-panel px-4 pb-1 pt-3 text-tip ${tips === "" ? "border-dashed border-tip" : "border-tip"}`}>
            <span className="block font-semibold">Tips</span>
            <span className="flex items-baseline font-number text-[4rem] leading-tight">
              {tips !== "" && <span aria-hidden="true">$</span>}
              <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="Add later" value={tips} onChange={(e) => setTips(e.target.value)}
                className="h-20 w-full min-w-0 bg-transparent outline-none placeholder:text-tip" />
            </span>
          </label>
          <label className="flex min-h-14 items-center justify-between gap-3 border-2 border-edge bg-panel px-4 focus-within:border-cream">
            <span>Tip-out <span className="text-sm text-mist">to kitchen, bar or host</span></span>
            <span className="flex items-baseline font-number text-[1.75rem]">
              <span aria-hidden="true">$</span>
              <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={tipOut} onChange={(e) => setTipOut(e.target.value)}
                className="min-w-0 bg-transparent outline-none placeholder:text-cream" style={{ width: `${Math.max(1, tipOut.length) * 0.42 + 0.1}em` }} />
            </span>
          </label>
        </>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="box">
          <span>Where</span>
          <select value={jobId} onChange={(e) => setJobId(e.target.value)}>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
          </select>
        </label>
        <label className="box"><span>Date</span><input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></label>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <label className="box"><span>Start</span><input type="time" required value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="box"><span>End</span><input type="time" required value={end} onChange={(e) => setEnd(e.target.value)} /></label>
        <label className="box"><span>Break, min</span><input type="number" inputMode="numeric" min="0" step="1" value={breakMin} onChange={(e) => setBreakMin(e.target.value)} /></label>
      </div>
      <p className="text-sm text-mist">Only count breaks you weren&apos;t paid for.</p>
      <label className="box"><span>Note (optional)</span><input maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} /></label>

      {shift && <button type="button" className="link text-warn" onClick={remove}>{confirmDelete ? "Tap again to delete" : "Delete shift"}</button>}

      <div className="sticky bottom-0 -mx-5 bg-pine px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        {error && <p role="alert" className="mb-2 font-semibold text-warn">{error}</p>}
        <button type="submit" className="btn w-full">Save shift</button>
      </div>
    </form>
  );
}
