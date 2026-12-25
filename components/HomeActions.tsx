"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { money } from "@/lib/calc";
import { toKey, toTime } from "@/lib/dates";
import { updateData, useNow } from "@/lib/store";
import type { AppData } from "@/lib/types";
import { useLive } from "./useLive";

// The buttons that stay above the tabs on Home.
export default function HomeActions({ data, jobId }: { data: AppData; jobId?: string }) {
  const [choosing, setChoosing] = useState(false);
  const jobs = data.jobs.filter((j) => !j.archived);
  const bar = "fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))]";

  function clockIn(id: string) {
    updateData((d) => ({ ...d, clockedIn: { jobId: id, at: new Date().toISOString() } }));
    setChoosing(false);
  }

  if (data.clockedIn) return <Working data={data} bar={bar} />;

  if (choosing) {
    return (
      <section className={`${bar} on-cream bg-cream text-pine`}>
        <div className="mx-auto max-w-md px-5 py-4">
          <h2 className="font-semibold">Where are you working?</h2>
          <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
            {jobs.map((j) => <button key={j.id} type="button" className="min-h-14 w-full bg-pine px-5 text-lg font-semibold text-cream active:bg-line" onClick={() => clockIn(j.id)}>{j.name}</button>)}
          </div>
          <button type="button" className="link mt-1" onClick={() => setChoosing(false)}>Cancel</button>
        </div>
      </section>
    );
  }

  // skip the question when there's only one answer
  const only = jobId ?? (jobs.length === 1 ? jobs[0].id : undefined);
  return (
    <div className={`${bar} bg-pine`}>
      <div className="mx-auto grid max-w-md grid-cols-2 gap-3 px-5 py-3">
        <button type="button" className="btn" onClick={() => (only ? clockIn(only) : setChoosing(true))}>Clock in</button>
        <Link href="/shifts/edit" className="btn-plain">Add a shift</Link>
      </div>
    </div>
  );
}

function Working({ data, bar }: { data: AppData; bar: string }) {
  const router = useRouter();
  const now = useNow();
  const extra = useLive(data);
  const [sure, setSure] = useState(false);
  const { jobId, at } = data.clockedIn!;
  const started = new Date(at);
  const mins = Math.max(0, Math.floor((now - started.getTime()) / 60000));

  // opens the form with the times filled in, nothing is lost if you go back
  function clockOut() {
    const q = new URLSearchParams({ clock: "1", job: jobId, date: toKey(started), start: toTime(started), end: toTime(new Date()) });
    router.push(`/shifts/edit?${q}`);
  }

  return (
    <section className={`${bar} on-cream bg-cream text-pine`}>
      <div className="mx-auto max-w-md px-5 pb-3 pt-4">
        <p className="truncate font-semibold">At {data.jobs.find((j) => j.id === jobId)?.name}, {Math.floor(mins / 60)} h {mins % 60} min so far</p>
        <p className="font-number text-[2.5rem] leading-tight tabular-nums">+{money(extra)} so far this shift</p>
        <div className="mt-2 flex gap-3">
          <button type="button" className="min-h-14 flex-1 bg-pine px-5 text-lg font-semibold text-cream active:bg-line" onClick={clockOut}>Clock out</button>
          <button type="button" className="min-h-14 px-3 text-base font-semibold underline underline-offset-4"
            onClick={() => (sure ? updateData((d) => ({ ...d, clockedIn: null })) : setSure(true))}>
            {sure ? "Tap to discard" : "Cancel"}
          </button>
        </div>
      </div>
    </section>
  );
}
