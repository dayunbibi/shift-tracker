"use client";

import Link from "next/link";
import JobForm from "./JobForm";
import { useData, useReady } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { useAccount } from "@/lib/sync";
import type { AppData } from "@/lib/types";

// Waits for the saved data, and asks for a first job if there isn't one yet.
export default function Page({ children }: { children: (data: AppData) => React.ReactNode }) {
  const data = useData();
  const ready = useReady();
  const { user } = useAccount();
  if (!ready) return <p className="py-10 text-center">Loading…</p>;
  if (!data.jobs.some((j) => !j.archived)) {
    return (
      <>
        <h1 className="text-2xl font-bold">Add your first job</h1>
        <p className="mb-4 mt-1">Then log a shift to see what you really make per hour.</p>
        <JobForm />
        {supabase && !user && <Link href="/account" className="link mt-3">I already have an account</Link>}
      </>
    );
  }
  return children(data);
}
