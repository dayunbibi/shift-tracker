"use client";

import { useState } from "react";
import MinimumWage from "@/components/MinimumWage";
import { toKey, weekStart } from "@/lib/dates";
import { newId, updateData } from "@/lib/store";
import type { Job, PayFrequency } from "@/lib/types";

export default function JobForm({ job, onDone }: { job?: Job; onDone?: () => void }) {
  const [name, setName] = useState(job?.name ?? "");
  const [wage, setWage] = useState(job ? String(job.wage) : "");
  const [getsTips, setGetsTips] = useState(job?.getsTips ?? true);
  const [tipsPaid, setTipsPaid] = useState<Job["tipsPaid"]>(job?.tipsPaid ?? "direct");
  const [vacationPay, setVacationPay] = useState(job?.vacationPay ?? false);
  const [freq, setFreq] = useState<PayFrequency>(job?.payFrequency ?? "biweekly");
  const [payStart, setPayStart] = useState(job?.payStart ?? weekStart(toKey(new Date())));
  const [error, setError] = useState("");

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Add the name of the place.");
    const saved: Job = {
      ...job, // keeps the holiday choices
      id: job?.id ?? newId(),
      name: name.trim(),
      wage: Number(wage),
      getsTips,
      tipsPaid,
      vacationPay,
      payFrequency: freq,
      payStart,
      archived: job?.archived ?? false,
    };
    try {
      updateData((d) => ({ ...d, jobs: job ? d.jobs.map((j) => (j.id === job.id ? saved : j)) : [...d.jobs, saved] }));
      onDone?.();
    } catch {
      setError("Couldn't save. Your browser storage may be full or turned off.");
    }
  }

  const check = "flex min-h-11 items-center gap-3 text-base";
  return (
    <form onSubmit={save} className="card space-y-4">
      <div>
        <label className="label" htmlFor="job-name">Where do you work?</label>
        <input id="job-name" required maxLength={40} className="field" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="job-wage">Hourly wage ($)</label>
        <input id="job-wage" type="number" inputMode="decimal" required min="0.01" step="0.01" className="field" value={wage} onChange={(e) => setWage(e.target.value)} />
        {job && <p className="mt-1 text-sm text-mist">A new wage only applies to shifts you add from now on.</p>}
        <MinimumWage />
      </div>
      <label className={check}>
        <input type="checkbox" className="size-5" checked={getsTips} onChange={(e) => setGetsTips(e.target.checked)} />
        I get tips here
      </label>
      {getsTips && (
        <div>
          <label className="label" htmlFor="tips-paid">How do you get your tips?</label>
          <select id="tips-paid" className="field" value={tipsPaid} onChange={(e) => setTipsPaid(e.target.value as Job["tipsPaid"])}>
            <option value="direct">Cash or straight to me</option>
            <option value="cheque">On my pay cheque</option>
          </select>
        </div>
      )}
      <label className={check}>
        <input type="checkbox" className="size-5" checked={vacationPay} onChange={(e) => setVacationPay(e.target.checked)} />
        4% vacation pay on every cheque
      </label>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="freq">Paid</label>
          <select id="freq" className="field" value={freq} onChange={(e) => setFreq(e.target.value as PayFrequency)}>
            <option value="weekly">Every week</option>
            <option value="biweekly">Every 2 weeks</option>
            <option value="semimonthly">Twice a month</option>
            <option value="monthly">Once a month</option>
          </select>
        </div>
        {(freq === "weekly" || freq === "biweekly") && (
          <div>
            <label className="label" htmlFor="pay-start">A period starts on</label>
            <input id="pay-start" type="date" required className="field" value={payStart} onChange={(e) => setPayStart(e.target.value)} />
          </div>
        )}
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-warn">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" className="btn flex-1">{job ? "Save changes" : "Add this job"}</button>
        {onDone && <button type="button" className="btn-plain" onClick={onDone}>Cancel</button>}
      </div>
    </form>
  );
}
