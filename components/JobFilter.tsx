import type { Job } from "@/lib/types";

export default function JobFilter({ jobs, value, onChange }: { jobs: Job[]; value: string; onChange: (id: string) => void }) {
  if (jobs.length < 2) return null;
  return (
    <div role="group" aria-label="Filter by job" className="mb-4 flex gap-2 overflow-x-auto pb-1">
      {[{ id: "all", name: "All jobs" }, ...jobs].map((j) => (
        <button key={j.id} type="button" aria-pressed={value === j.id} onClick={() => onChange(j.id)}
          className={`h-11 shrink-0 rounded-full border px-4 text-sm font-semibold ${value === j.id ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-400 bg-white"}`}>
          {j.name}
        </button>
      ))}
    </div>
  );
}
