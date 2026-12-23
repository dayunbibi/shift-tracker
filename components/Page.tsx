"use client";

import JobForm from "./JobForm";
import { useData, useReady } from "@/lib/store";
import type { AppData } from "@/lib/types";

// Waits for the saved data, and asks for a first job if there isn't one yet.
export default function Page({ children }: { children: (data: AppData) => React.ReactNode }) {
  const data = useData();
  const ready = useReady();
  if (!ready) return <p className="py-10 text-center">Loading…</p>;
  if (!data.jobs.some((j) => !j.archived)) {
    return (
      <>
        <h1 className="text-2xl font-bold">Add your first job</h1>
        <p className="mb-4 mt-1">Then log a shift to see what you really make per hour. Everything stays on this device.</p>
        <JobForm />
      </>
    );
  }
  return children(data);
}
