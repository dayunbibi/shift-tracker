"use client";

import Link from "next/link";
import { useState } from "react";
import JobForm from "@/components/JobForm";
import MinimumWage from "@/components/MinimumWage";
import { money, round2, shiftHours, shiftWages } from "@/lib/calc";
import { toKey } from "@/lib/dates";
import { extraPay } from "@/lib/ontario";
import { parseBackup, updateData, useData, useReady } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { useAccount } from "@/lib/sync";
import type { AppData, Province } from "@/lib/types";

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// quotes the cell, and stops a spreadsheet from running text like =SUM() as a formula
const cell = (v: string | number) => {
  const s = typeof v === "string" && /^[=+\-@]/.test(v) ? `'${v}` : String(v);
  return `"${s.replaceAll('"', '""')}"`;
};

function toCsv(data: AppData) {
  const head = ["Date", "Job", "Start", "End", "Break (min)", "Hours", "Wage", "Wages", "Overtime and holiday extra", "Tips", "Tip-out", "Note"];
  const extra = extraPay(data);
  const rows = [...data.shifts].sort((a, b) => a.date.localeCompare(b.date)).map((s) => [
    s.date, data.jobs.find((j) => j.id === s.jobId)?.name ?? "", s.start, s.end, s.breakMin,
    round2(shiftHours(s)), s.wage, shiftWages(s), extra[s.id] ?? 0, s.tips ?? "", s.tipOut, s.note,
  ]);
  return "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export default function SettingsPage() {
  const data = useData();
  const ready = useReady();
  const { user, status } = useAccount();
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [incoming, setIncoming] = useState<AppData | null>(null);

  if (!ready) return <p className="py-10 text-center">Loading…</p>;

  const today = toKey(new Date());
  const setSettings = (s: Partial<AppData["settings"]>) => updateData((d) => ({ ...d, settings: { ...d.settings, ...s } }));

  function removeJob(id: string) {
    const used = data.shifts.some((s) => s.jobId === id);
    updateData((d) => ({
      ...d,
      // jobs with shifts are only hidden, so past pay stays correct
      jobs: used ? d.jobs.map((j) => (j.id === id ? { ...j, archived: true } : j)) : d.jobs.filter((j) => j.id !== id),
      clockedIn: d.clockedIn?.jobId === id ? null : d.clockedIn,
    }));
  }

  async function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const parsed = parseBackup(await file.text());
    setIncoming(parsed);
    setMessage(parsed ? "" : "That file isn't a Shift Tracker backup.");
  }

  return (
    <>
      <h1 className="title mb-4">Settings</h1>
      {supabase && (
        <Link href="/account" className="card mb-6 block">
          <span className="block font-semibold underline underline-offset-4">{user ? user.email : "Sign in or create an account"}</span>
          <span className="text-sm">{!user ? "Use your shifts on your phone and computer." : status === "error" ? "Not synced yet" : status === "synced" ? "Synced" : "Syncing…"}</span>
        </Link>
      )}
      <h2 className="mb-2 text-xl font-semibold">Your jobs</h2>
      <ul className="space-y-3">
        {data.jobs.map((j) => (
          <li key={j.id}>
            {editing === j.id ? <JobForm job={j} onDone={() => setEditing(null)} /> : (
              <div className="card">
                <p className="font-semibold">{j.name}{j.archived && " (left)"}</p>
                <p className="text-sm">{money(j.wage)} an hour{j.getsTips ? ", tips" : ""}</p>
                <div className="flex gap-5">
                  <button type="button" className="link" onClick={() => setEditing(j.id)}>Edit</button>
                  {j.archived
                    ? <button type="button" className="link" onClick={() => updateData((d) => ({ ...d, jobs: d.jobs.map((x) => (x.id === j.id ? { ...x, archived: false } : x)) }))}>Work here again</button>
                    : <button type="button" className="link" onClick={() => removeJob(j.id)}>I left this job</button>}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing === "new"
        ? <div className="mt-3"><JobForm onDone={() => setEditing(null)} /></div>
        : <button type="button" className="btn mt-3 w-full" onClick={() => setEditing("new")}>Add a job</button>}

      <section className="card mt-6 space-y-4">
        <div>
          <label className="label" htmlFor="province">Where you work</label>
          <select id="province" className="field" value={data.settings.province} onChange={(e) => setSettings({ province: e.target.value as Province })}>
            <option value="ON">Ontario</option>
            <option value="OTHER">Another province (not Quebec)</option>
          </select>
          <MinimumWage />
        </div>
        <div>
          <label className="label" htmlFor="limit">Weekly hours limit (optional)</label>
          <input id="limit" type="number" inputMode="decimal" min="1" step="0.5" className="field" placeholder="No limit"
            value={data.settings.weeklyLimit ?? ""}
            onChange={(e) => setSettings({ weeklyLimit: Number(e.target.value) > 0 ? Number(e.target.value) : null })} />
          <p className="mt-1 text-sm text-mist">Counts hours from all your jobs together, Monday to Sunday.</p>
        </div>
      </section>

      <section className="card mt-4 space-y-3">
        <h2 className="font-semibold">Backup</h2>
        <p className="text-sm">{user ? "Your shifts are saved in your account. You can also keep a copy." : "Your shifts are only saved on this device. Clearing browser data deletes them, so save a backup now and then."}</p>
        <button type="button" className="btn-plain w-full" onClick={() => download(`shifts-${today}.json`, JSON.stringify(data, null, 2), "application/json")}>Save a backup</button>
        <button type="button" className="btn-plain w-full" onClick={() => download(`shifts-${today}.csv`, toCsv(data), "text/csv")}>Export to a spreadsheet</button>
        <div>
          <label className="label" htmlFor="restore">Restore a backup</label>
          <input id="restore" type="file" accept="application/json,.json" className="mt-2 w-full text-sm" onChange={pickFile} />
        </div>
        {incoming && (
          <div>
            <p className="text-sm">Replace everything here with {incoming.jobs.length} jobs and {incoming.shifts.length} shifts from the file?{user && " This changes your other devices too."}</p>
            <div className="mt-2 flex gap-3">
              <button type="button" className="btn flex-1" onClick={() => { updateData(() => incoming); setIncoming(null); setMessage("Backup restored."); }}>Replace</button>
              <button type="button" className="btn-plain" onClick={() => setIncoming(null)}>Cancel</button>
            </div>
          </div>
        )}
        <p role="status" className="text-sm font-semibold">{message}</p>
      </section>
    </>
  );
}
