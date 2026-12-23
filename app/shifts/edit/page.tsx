"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import Page from "@/components/Page";
import ShiftForm from "@/components/ShiftForm";

function Edit() {
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? undefined;
  return (
    <Page>
      {(data) => (
        <ShiftForm
          key={params.toString()}
          data={data}
          shift={data.shifts.find((s) => s.id === get("id"))}
          preset={{ jobId: get("job"), date: get("date"), start: get("start"), end: get("end"), fromClock: get("clock") === "1" }}
        />
      )}
    </Page>
  );
}

export default function EditShiftPage() {
  return <Suspense><Edit /></Suspense>;
}
