import type { Job } from "@/lib/types";

export default function JobFilter({ jobs, value, onChange }: { jobs: Job[]; value: string; onChange: (id: string) => void }) {
  if (jobs.length < 2) return null;
  return (
    <div role="group" aria-label="Filter by job" className="-mx-5 mb-3 flex gap-6 overflow-x-auto px-5 [scrollbar-width:none]">
      {[{ id: "all", name: "All jobs" }, ...jobs].map((j) => (
        <button key={j.id} type="button" aria-pressed={value === j.id} onClick={() => onChange(j.id)}
          className={`h-11 shrink-0 border-b-3 text-base font-semibold -outline-offset-3 ${value === j.id ? "border-cream" : "border-transparent text-mist"}`}>
          {j.name}
        </button>
      ))}
    </div>
  );
}
