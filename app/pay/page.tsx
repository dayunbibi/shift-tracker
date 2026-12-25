"use client";

import { useState } from "react";
import Poured from "@/components/Poured";
import Page from "@/components/Page";
import { hoursText, isDone, money, round2, summarize } from "@/lib/calc";
import { addDays, formatRange, payPeriod, toKey } from "@/lib/dates";
import { grossPay } from "@/lib/ontario";
import { deductions, LATEST_YEAR } from "@/lib/payroll";
import { updateData, useNow } from "@/lib/store";
import type { AppData, HolidayChoice, PayStub } from "@/lib/types";

export default function PayPage() {
  return <Page>{(data) => <Pay data={data} />}</Page>;
}

function Pay({ data }: { data: AppData }) {
  const now = useNow();
  const [picked, setPicked] = useState("");
  const [date, setDate] = useState("");
  const job = data.jobs.find((j) => j.id === picked) ?? data.jobs.find((j) => !j.archived)!;
  const period = payPeriod(job, date || toKey(new Date(now)));

  const ontario = data.settings.province === "ON";
  const finished = data.shifts.filter((s) => isDone(s, now));
  const sum = summarize(finished.filter((s) => s.jobId === job.id && s.date >= period.start && s.date <= period.end));
  const pay = grossPay(job, finished, period, toKey(new Date(now)), ontario);
  const chequeTips = job.tipsPaid === "cheque" ? sum.tips : 0;
  const directTips = round2(sum.tips - chequeTips);
  const gross = round2(pay.total + chequeTips);
  const year = Number(period.end.slice(0, 4));
  const d = deductions(gross, job.payFrequency, data.settings.province, year);
  const stub = data.stubs.find((s) => s.jobId === job.id && s.periodStart === period.start);

  const pickHoliday = (day: string, choice: HolidayChoice) => updateData((d) => ({
    ...d, jobs: d.jobs.map((j) => (j.id === job.id ? { ...j, holidays: { ...j.holidays, [day]: choice } } : j)),
  }));

  return (
    <>
      <h1 className="title mb-4">Pay</h1>
      {data.jobs.length > 1 && (
        <div className="mb-4">
          <label className="label" htmlFor="pay-job">Job</label>
          <select id="pay-job" className="field" value={job.id} onChange={(e) => { setPicked(e.target.value); setDate(""); }}>
            {data.jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
          </select>
        </div>
      )}
      <section>
        <div className="flex items-center justify-between font-semibold">
          <button type="button" className="h-11 pr-4" onClick={() => setDate(addDays(period.start, -1))}>Previous</button>
          <p>{formatRange(period.start, period.end)}</p>
          <button type="button" className="h-11 pl-4" onClick={() => setDate(addDays(period.end, 1))}>Next</button>
        </div>
        <h2 className="mt-3 text-xl font-semibold">{directTips !== 0 ? "In your pocket" : "On your cheque, estimated"}</h2>
        <Poured hero total={round2(d.net + directTips)} tips={directTips} />
        <dl className="mt-4 divide-y divide-line border-y border-line">
          <Line name={`Wages, ${hoursText(pay.regular.hours)}`} value={pay.regular.pay} />
          {pay.overtime.hours > 0 && <Line name={`Overtime at 1.5x, ${hoursText(pay.overtime.hours)}`} value={pay.overtime.pay} />}
          {pay.holidayWork.hours > 0 && <Line name={`Holiday hours at 1.5x, ${hoursText(pay.holidayWork.hours)}`} value={pay.holidayWork.pay} />}
          {pay.days.filter((h) => h.pay > 0).map((h) => <Line key={h.date} name={`Holiday pay, ${h.name}`} value={h.pay} />)}
          {job.vacationPay && <Line name="Vacation pay, 4%" value={pay.vacation} />}
          {chequeTips !== 0 && <Line name="Tips on cheque" value={chequeTips} tip />}
          <Line name="CPP" value={-d.cpp} />
          <Line name="EI" value={-d.ei} />
          <Line name="Federal tax" value={-d.federal} />
          {data.settings.province === "ON" && <Line name="Ontario tax" value={-d.provincial} />}
          <Line name="Cheque, estimated" value={d.net} bold />
          {directTips !== 0 && <Line name="Tips paid to you" value={directTips} tip />}
        </dl>
        <p className="mt-3 text-sm text-mist">
          An estimate, not tax advice. {ontario ? "Overtime starts after 44 hours in a week at this job." : "Overtime and holiday pay aren't included for your province yet."}
          {data.settings.province !== "ON" && " Provincial tax isn't included for your province yet, so your cheque will be lower."}
          {directTips !== 0 && " Tips count as income, so you report them at tax time even when nothing was taken off."}
          {year > LATEST_YEAR && ` Rates for ${year} aren't in the app yet, so this uses ${LATEST_YEAR}.`}
        </p>
      </section>
      {pay.days.length > 0 && (
        <section className="card mt-4 space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Public holidays</h2>
            <p className="text-sm">Holiday pay is your regular wages from the four weeks before, divided by 20. It&apos;s small or $0 if you just started.</p>
          </div>
          {pay.days.map((h) => (
            <div key={h.date}>
              <label className="label" htmlFor={`holiday-${h.date}`}>{h.name}, {h.worked ? "you worked" : "you didn't work"}</label>
              <select id={`holiday-${h.date}`} className="field" value={h.choice} onChange={(e) => pickHoliday(h.date, e.target.value as HolidayChoice)}>
                <option value="paid">{h.worked ? "Holiday pay and 1.5x for my hours" : "Holiday pay"}</option>
                <option value="later">Paid day off later instead</option>
                <option value="none">No holiday pay, I missed a shift</option>
              </select>
            </div>
          ))}
          <p className="text-sm text-mist">Missing your scheduled shift right before or after a holiday, without a good reason, can cost you the holiday pay.</p>
        </section>
      )}
      <StubCheck key={`${job.id}-${period.start}`} jobId={job.id} periodStart={period.start} stub={stub} hours={sum.hours} gross={gross} net={d.net} />
    </>
  );
}

function Line({ name, value, bold, tip }: { name: string; value: number; bold?: boolean; tip?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-2 ${tip ? "text-tip" : ""} ${bold ? "text-xl font-semibold" : ""}`}>
      <dt>{name}</dt><dd className="font-number text-[1.75rem] font-normal leading-none tabular-nums">{money(value === 0 ? 0 : value)}</dd>
    </div>
  );
}

type StubProps = { jobId: string; periodStart: string; stub?: PayStub; hours: number; gross: number; net: number };

function StubCheck({ jobId, periodStart, stub, hours, gross, net }: StubProps) {
  const [form, setForm] = useState({
    hours: stub ? String(stub.hours) : "",
    gross: stub ? String(stub.gross) : "",
    net: stub ? String(stub.net) : "",
  });

  function save(e: React.FormEvent) {
    e.preventDefault();
    const saved: PayStub = { jobId, periodStart, hours: Number(form.hours), gross: Number(form.gross), net: Number(form.net) };
    updateData((d) => ({
      ...d,
      stubs: [...d.stubs.filter((s) => !(s.jobId === jobId && s.periodStart === periodStart)), saved],
    }));
  }

  const input = (key: keyof typeof form, label: string) => (
    <div>
      <label className="label" htmlFor={`stub-${key}`}>{label}</label>
      <input id={`stub-${key}`} type="number" inputMode="decimal" min="0" step="0.01" required className="field"
        value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  const results: { text: string; bad: boolean }[] = [];
  if (stub) {
    const h = round2(stub.hours - hours);
    const g = round2(stub.gross - gross);
    if (h < 0) results.push({ bad: true, text: `Your stub is missing ${hoursText(-h)}.` });
    if (h > 0) results.push({ bad: false, text: `Your stub has ${hoursText(h)} more than you logged.` });
    if (g < -1) results.push({ bad: true, text: `Gross pay is ${money(-g)} less than your shifts add up to.` });
    if (g > 1) results.push({ bad: false, text: `Gross pay is ${money(g)} more than your shifts add up to.` });
    if (results.length === 0) results.push({ bad: false, text: "Hours and gross pay match your shifts." });
    const n = round2(stub.net - net);
    if (Math.abs(n) > 5) results.push({ bad: false, text: `Take-home is ${money(Math.abs(n))} ${n < 0 ? "less" : "more"} than our estimate. Taxes can differ, so check the gross first.` });
  }

  return (
    <section className="card mt-4">
      <h2 className="text-xl font-semibold">Check your pay stub</h2>
      <p className="mb-3 text-sm">Copy these three numbers from the stub for this period.</p>
      <form onSubmit={save}>
        <div className="grid grid-cols-3 gap-2">{input("hours", "Hours")}{input("gross", "Gross ($)")}{input("net", "Net ($)")}</div>
        <button type="submit" className="btn mt-3 w-full">Compare</button>
      </form>
      <ul className="mt-3 space-y-1" aria-live="polite">
        {results.map((r) => <li key={r.text} className={r.bad ? "font-semibold text-warn" : ""}>{r.text}</li>)}
      </ul>
    </section>
  );
}
